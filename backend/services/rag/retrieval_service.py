"""Vector retrieval with a retry ladder + optional public-law corpus merge."""

from __future__ import annotations
from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from services.rag.embedding_service import embed_query

log = get_logger(__name__)


def _search_collection(
    *,
    collection_name: str,
    vector_index: str,
    query_vec: list[float],
    limit: int,
    source_types: list[str] | None,
    owner_ids: list[str] | None,
    min_similarity: float,
) -> list[dict]:
    """Internal helper to run a $vectorSearch pipeline."""
    filt: dict = {}
    
    # Only filter by owner if provided and not a wildcard
    if owner_ids:
        if "*" not in owner_ids:
            filt["owner_id"] = {
                "$in": [ObjectId(o) for o in owner_ids if o and o != "*"]
            }
            
    # Filter by source_type if provided
    if source_types:
        filt["source_type"] = {"$in": source_types}
        
    # Clean up empty filters
    filt = {k: v for k, v in filt.items() if v not in (None, {}, [])}

    pipeline = [
        {
            "$vectorSearch": {
                "index": vector_index,
                "path": "embedding",
                "queryVector": query_vec,
                "numCandidates": max(limit * 10, 100),
                "limit": limit,
                **({"filter": filt} if filt else {}),
            }
        },
        {"$addFields": {"score": {"$meta": "vectorSearchScore"}}},
        {"$match": {"score": {"$gte": min_similarity}}},
    ]

    col = get_collection(collection_name)
    return list(col.aggregate(pipeline))


def retrieve(
    *,
    query: str,
    limit: int = 8,
    source_types: list[str] | None = None,
    owner_ids: list[str] | None = None,
    min_similarity: float = 0.35,
    include_public_corpus: bool = True,
) -> list[dict]:
    """Return ranked chunks with normalized fields."""
    query_vec = embed_query(query)

    def _norm(rows: list[dict]) -> list[dict]:
        out = []
        for r in rows:
            out.append({
                "text": r.get("text", ""),
                "score": r.get("score", 0),
                "source_type": r.get("source_type"),
                "source_id": str(r["source_id"]) if r.get("source_id") else None,
                "metadata": r.get("metadata") or {},
            })
        return out

    # ── Tier 1: user documents (strict) ─────────────────────────
    private = _search_collection(
        collection_name=Collections.AI_EMBEDDINGS,
        vector_index="vector_index", # Ensure this matches your MongoDB Atlas/Index name
        query_vec=query_vec,
        limit=limit,
        source_types=source_types,
        owner_ids=owner_ids,
        min_similarity=min_similarity,
    )

    # ── Retry: lower threshold if nothing found ─────────────────
    if not private:
        private = _search_collection(
            collection_name=Collections.AI_EMBEDDINGS,
            vector_index="vector_index",
            query_vec=query_vec,
            limit=limit * 2,
            source_types=source_types,
            owner_ids=owner_ids,
            min_similarity=max(0.15, min_similarity - 0.20),
        )

    # ── Tier 2: public law corpus ───────────────────────────────
    public: list[dict] = []
    if include_public_corpus:
        try:
            public = _search_collection(
                collection_name=Collections.SHARED_LEGAL_CORPUS,
                vector_index="public_law_vector_index", # Ensure this matches your index name
                query_vec=query_vec,
                limit=limit,
                source_types=None,
                owner_ids=None,
                min_similarity=max(0.20, min_similarity - 0.10),
            )
        except Exception as e:
            log.info("Tier 2 (Public Law) search failed or skipped: %s", e)
            public = []

    # Merge and sort by score
    merged = _norm(private) + _norm(public)
    merged.sort(key=lambda c: c["score"], reverse=True)
    return merged[:limit]


def build_context(chunks: list[dict], *, max_chars: int = 6000) -> str:
    """Citation-tagged context block."""
    parts: list[str] = []
    total = 0
    for i, c in enumerate(chunks, start=1):
        meta = c.get("metadata") or {}
        label = (
            meta.get("title")
            or meta.get("file_name")
            or f"{c.get('source_type', 'item')} "
               f"#{str(c.get('source_id') or '')[:6]}"
        )
        header = f"[{i}] ({c.get('source_type')}: {label})"
        block = f"{header}\n{c['text']}\n"
        if total + len(block) > max_chars:
            break
        parts.append(block)
        total += len(block)
    return "\n---\n".join(parts)





