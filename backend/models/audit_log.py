"""Immutable audit trail — SRS FR-8, FR-73, FR-85, NFR-12."""

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def audit_logs_col():
    return get_collection(Collections.AUDIT_LOGS)


def record_audit(
    *,
    module: str,
    action: str,
    entity_type: str,
    actor_id=None,
    actor_role: str | None = None,
    entity_id=None,
    before_state: dict | None = None,
    after_state: dict | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> dict:
    doc = {
        "_id": new_object_id(),
        "actor_id": actor_id,
        "actor_role": actor_role,
        "module": module,
        "action": action,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "before_state": before_state,
        "after_state": after_state,
        "ip_address": ip_address,
        "user_agent": user_agent,
        "created_at": utcnow(),
    }
    audit_logs_col().insert_one(doc)
    return doc


def list_audit_logs(module: str | None = None, limit: int = 200) -> list[dict]:
    q = {"module": module} if module else {}
    return list(audit_logs_col().find(q).sort("created_at", -1).limit(limit))