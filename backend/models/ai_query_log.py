"""RAG query log — full audit trail (NFR-12, FR-158)."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def query_log_col():
    return get_collection(Collections.AI_QUERY_LOGS)


def log_query(
    *,
    user_id,
    query: str,
    response: str,
    citations: list[dict],
    model: str,
    latency_ms: int,
    token_count_in: int = 0,
    token_count_out: int = 0,
    guardrails_triggered: list[str] | None = None,
) -> dict:
    doc = {
        "_id": new_object_id(),
        "user_id": ObjectId(str(user_id)) if user_id else None,
        "query": query,
        "response": response,
        "citations": citations,
        "model": model,
        "latency_ms": latency_ms,
        "token_count_in": token_count_in,
        "token_count_out": token_count_out,
        "guardrails_triggered": guardrails_triggered or [],
        "created_at": utcnow(),
    }
    query_log_col().insert_one(doc)
    return doc


def list_recent(limit: int = 100) -> list[dict]:
    return list(query_log_col().find({}).sort("created_at", -1).limit(limit))