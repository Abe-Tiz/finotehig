"""
Embedding + chunk store for RAG (SRS FR-154, FR-156).
One document → N chunks. Each chunk = 1 vector + text + metadata.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def embeddings_col():
    return get_collection(Collections.AI_EMBEDDINGS)


def insert_chunks(
    *,
    owner_id,
    source_type: str,
    source_id,
    chunks: list[dict],
    model: str,
) -> int:
    if not chunks:
        return 0
    now = utcnow()
    docs = []
    for c in chunks:
        docs.append({
            "_id": new_object_id(),
            "owner_id": ObjectId(str(owner_id)),
            "source_type": source_type,
            "source_id": ObjectId(str(source_id)),
            "chunk_index": int(c.get("chunk_index", 0)),
            "text": c["text"],
            "embedding": c["embedding"],
            "embedding_model": model,
            "metadata": c.get("metadata", {}),
            "created_at": now,
        })
    embeddings_col().insert_many(docs)
    return len(docs)


def delete_by_source(*, source_type: str, source_id) -> int:
    res = embeddings_col().delete_many({
        "source_type": source_type,
        "source_id": ObjectId(str(source_id)),
    })
    return res.deleted_count


def count_by_source(*, source_type: str, source_id) -> int:
    return embeddings_col().count_documents({
        "source_type": source_type,
        "source_id": ObjectId(str(source_id)),
    })


def vector_search(
    *,
    query_vector: list[float],
    limit: int = 10,
    source_types: list[str] | None = None,
    owner_ids: list[str] | None = None,
    num_candidates: int = 100,
) -> list[dict]:
    """MongoDB Atlas Vector Search with in-process cosine fallback."""
    filter_q: dict = {}
    if source_types:
        filter_q["source_type"] = {"$in": source_types}
    if owner_ids:
        filter_q["owner_id"] = {"$in": [ObjectId(str(x)) for x in owner_ids]}

    pipeline = [
        {
            "$vectorSearch": {
                "index": "vector_index",
                "path": "embedding",
                "queryVector": query_vector,
                "numCandidates": num_candidates,
                "limit": limit,
                **({"filter": filter_q} if filter_q else {}),
            }
        },
        {
            "$project": {
                "text": 1,
                "source_type": 1,
                "source_id": 1,
                "chunk_index": 1,
                "metadata": 1,
                "score": {"$meta": "vectorSearchScore"},
            }
        },
    ]
    try:
        return list(embeddings_col().aggregate(pipeline))
    except Exception:
        return _fallback_cosine_search(
            query_vector=query_vector, limit=limit, filter_q=filter_q
        )


def _fallback_cosine_search(*, query_vector, limit, filter_q) -> list[dict]:
    """In-process cosine similarity — safe for small corpora / dev."""
    import numpy as np
    q = np.array(query_vector, dtype="float32")
    q_norm = q / (np.linalg.norm(q) + 1e-9)

    results = []
    for doc in embeddings_col().find(
        filter_q,
        {"text": 1, "embedding": 1, "source_type": 1, "source_id": 1,
         "chunk_index": 1, "metadata": 1},
    ):
        v = np.array(doc["embedding"], dtype="float32")
        score = float(np.dot(v / (np.linalg.norm(v) + 1e-9), q_norm))
        results.append({**doc, "score": score})

    results.sort(key=lambda x: x["score"], reverse=True)
    return results[:limit]