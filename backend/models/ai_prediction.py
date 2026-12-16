"""Stored AI predictions (deadline, case strength)."""

from __future__ import annotations

from datetime import datetime, timezone
from bson import ObjectId

from core.collections import Collections
from core.database import get_collection


def _col():
    return get_collection(Collections.AI_PREDICTIONS)


def upsert(case_id, kind: str, payload: dict, actor_id) -> dict:
    now = datetime.now(timezone.utc)
    _col().update_one(
        {"case_id": ObjectId(str(case_id)), "kind": kind},
        {
            "$set": {
                **payload,
                "kind": kind,
                "case_id": ObjectId(str(case_id)),
                "generated_at": now,
                "generated_by": ObjectId(str(actor_id)),
            }
        },
        upsert=True,
    )
    return _col().find_one(
        {"case_id": ObjectId(str(case_id)), "kind": kind}, {"_id": 0},
    )


def find(case_id, kind: str) -> dict | None:
    return _col().find_one(
        {"case_id": ObjectId(str(case_id)), "kind": kind}, {"_id": 0},
    )