"""Record every AI invocation for billing, debugging, and compliance."""

from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from bson import ObjectId

from core.collections import Collections
from core.database import get_collection


def _col():
    return get_collection(Collections.AI_USAGE_EVENTS)


def ensure_indexes() -> None:
    """Idempotent. Real creation happens in core.database.ensure_indexes()."""
    from core.database import get_db, ASCENDING, DESCENDING
    db = get_db()
    db[Collections.AI_USAGE_EVENTS].create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)], name="ix_ai_usage_user",
    )
    db[Collections.AI_USAGE_EVENTS].create_index(
        [("module_key", ASCENDING), ("created_at", DESCENDING)], name="ix_ai_usage_module",
    )
    db[Collections.AI_USAGE_EVENTS].create_index(
        [("org_id", ASCENDING), ("created_at", DESCENDING)], name="ix_ai_usage_org",
    )


def record(
    *,
    user: dict,
    module_key: str,
    question: str | None = None,
    sources_used: list[str] | None = None,
    answer_source: str | None = None,
    model: str | None = None,
    latency_ms: int = 0,
    tokens_in: int = 0,
    tokens_out: int = 0,
    cost_usd: float = 0.0,
    guardrail_triggers: list[str] | None = None,
    extra: dict | None = None,
) -> None:
    try:
        now = datetime.now(timezone.utc)
        
        # 1. Write to the new AI_USAGE_EVENTS table (Phase 0 Architecture)
        _col().insert_one({
            "user_id": ObjectId(str(user["id"])),
            "org_id": ObjectId(str(user["org_id"])) if user.get("org_id") else None,
            "role": user.get("primary_role") or (user.get("roles") or [None])[0],
            "module_key": module_key,
            "question": question,
            "question_hash": hashlib.sha256(question.encode()).hexdigest() if question else None,
            "sources_used": sources_used or [],
            "answer_source": answer_source,
            "model": model,
            "latency_ms": latency_ms,
            "tokens_in": tokens_in,
            "tokens_out": tokens_out,
            "cost_usd": cost_usd,
            "guardrail_triggers": guardrail_triggers or [],
            "extra": extra or {},
            "created_at": now,
        })

        # 2. ALSO write to the legacy AI_QUERY_LOGS table so the Admin UI works
        try:
            legacy_col = get_collection(Collections.AI_QUERY_LOGS)
            legacy_col.insert_one({
                "user_id": ObjectId(str(user["id"])),
                "question": question,
                "answer_source": answer_source,
                "model": model,
                "latency_ms": latency_ms,
                "created_at": now,
            })
        except Exception as legacy_err:
            from core.logger import get_logger
            get_logger(__name__).warning("Failed to write to legacy ai_query_logs: %s", legacy_err)
            
    except Exception:
        from core.logger import get_logger
        get_logger(__name__).exception("ai_usage_events insert failed")