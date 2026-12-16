"""
AI document analysis store — SRS FR-154, FR-158.
AI output MUST be human-verified before treated as authoritative.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def analysis_col():
    return get_collection(Collections.AI_DOCUMENT_ANALYSIS)


def list_analyses_for_owner(
    *,
    owner_id,
    limit: int = 50,
    status: str = "all",
    query: str = "",
) -> list[dict]:
    """List document analyses owned by `owner_id`, enriched with document metadata."""
    docs_col = get_collection(Collections.DOCUMENTS)
    analyses = get_collection(Collections.AI_DOCUMENT_ANALYSIS)

    doc_ids = [
        d["_id"]
        for d in docs_col.find(
            {"owner_id": ObjectId(str(owner_id)), "deleted_at": None},
            {"_id": 1},
        )
    ]
    if not doc_ids:
        return []

    q: dict = {"document_id": {"$in": doc_ids}}

    if status == "verified":
        q["human_verified"] = True
    elif status == "pending":
        q["human_verified"] = {"$ne": True}

    if query:
        matching = list(
            docs_col.find(
                {
                    "_id": {"$in": doc_ids},
                    "file_name": {"$regex": query, "$options": "i"},
                },
                {"_id": 1},
            )
        )
        if not matching:
            return []
        q["document_id"] = {"$in": [d["_id"] for d in matching]}

    rows = list(analyses.find(q).sort("created_at", -1).limit(limit))

    doc_map = {
        d["_id"]: d
        for d in docs_col.find(
            {"_id": {"$in": [r["document_id"] for r in rows]}},
            {"_id": 1, "file_name": 1, "size": 1, "file_size_bytes": 1},
        )
    }

    out = []
    for r in rows:
        r = {**r}
        r["_id"] = str(r["_id"])
        r["document_id"] = str(r["document_id"])
        if r.get("verified_by"):
            r["verified_by"] = str(r["verified_by"])

        doc = doc_map.get(ObjectId(r["document_id"]))
        r["document"] = (
            {
                "id": str(doc["_id"]),
                "name": doc.get("file_name"),
                "size": doc.get("size") or doc.get("file_size_bytes") or 0,
            }
            if doc
            else None
        )
        out.append(r)
    return out


def create_analysis(
    *,
    document_id,
    summary: str,
    key_clauses: list[dict] | None = None,
    obligations: list[str] | None = None,
    risk_factors: list[str] | None = None,
    deadlines: list[dict] | None = None,
    named_entities: list[dict] | None = None,
    model_version: str = "unknown",
    chunk_count: int = 0,
) -> dict:
    doc = {
        "_id": new_object_id(),
        "document_id": ObjectId(str(document_id)),
        "summary": summary,
        "key_clauses": key_clauses or [],
        "obligations": obligations or [],
        "risk_factors": risk_factors or [],
        "deadlines": deadlines or [],
        "named_entities": named_entities or [],
        "model_version": model_version,
        "chunk_count": chunk_count,
        "human_verified": False,
        "verified_by": None,
        "verified_at": None,
        "created_at": utcnow(),
    }
    analysis_col().insert_one(doc)
    return doc


def find_analysis_by_document(document_id) -> dict | None:
    return analysis_col().find_one({"document_id": ObjectId(str(document_id))})


def find_analysis_by_id(analysis_id) -> dict | None:
    return analysis_col().find_one({"_id": ObjectId(str(analysis_id))})


def upsert_analysis(*, document_id, payload: dict) -> dict:
    """Create or update analysis for a document."""
    payload = dict(payload)
    payload.pop("_id", None)
    analysis_col().update_one(
        {"document_id": ObjectId(str(document_id))},
        {
            "$set": payload,
            "$setOnInsert": {
                "_id": new_object_id(),
                "document_id": ObjectId(str(document_id)),
                "human_verified": False,
                "verified_by": None,
                "verified_at": None,
                "created_at": utcnow(),
            },
        },
        upsert=True,
    )
    return find_analysis_by_document(document_id)


def mark_verified(analysis_id, *, verified_by) -> dict | None:
    analysis_col().update_one(
        {"_id": ObjectId(str(analysis_id))},
        {"$set": {
            "human_verified": True,
            "verified_by": ObjectId(str(verified_by)),
            "verified_at": utcnow(),
        }},
    )
    return find_analysis_by_id(analysis_id)




def mark_rejected(analysis_id) -> dict | None:
    """Clear verification on a document analysis."""
    col = get_collection(Collections.AI_DOCUMENT_ANALYSIS)  # singular — matches your constant
    aid = ObjectId(str(analysis_id))

    result = col.update_one(
        {"_id": aid},
        {"$set": {
            "human_verified": False,
            "verified_by": None,
            "verified_at": None,
        }},
    )
    if result.matched_count == 0:
        return None

    doc = col.find_one({"_id": aid})
    if doc:
        doc["_id"] = str(doc["_id"])
        doc["document_id"] = str(doc["document_id"])
        if doc.get("verified_by"):
            doc["verified_by"] = str(doc["verified_by"])
    return doc