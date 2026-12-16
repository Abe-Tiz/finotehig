# backend/services/lawyer_verification_gate.py
"""
Central gate for public lawyer visibility.

A lawyer is publicly visible when:
  - lawyer_profiles.is_publicly_visible == True
  - AND the matching user is status='active', user_type='lawyer'

Also exposes helpers so services don't have to reimplement the filter.

Never raises — returns empty results on failure.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection


# The canonical field name that decides public visibility.
VISIBLE_FLAG = "is_publicly_visible"


def users_col():
    return get_collection(Collections.USERS)


def profiles_col():
    return get_collection(Collections.LAWYER_PROFILES)


# ─────────────────────── ID lists ───────────────────────

def active_lawyer_user_ids() -> list[ObjectId]:
    """ObjectIds of users that are lawyers and active."""
    try:
        return list(users_col().distinct(
            "_id",
            {"user_type": "lawyer", "status": "active"},
        ))
    except Exception:
        return []


def publicly_visible_lawyer_user_ids() -> list[ObjectId]:
    """
    ObjectIds of users whose lawyer profile is publicly visible.
    Uses the boolean flag, not the legacy string status.
    """
    try:
        active_ids = active_lawyer_user_ids()
        if not active_ids:
            return []

        rows = profiles_col().distinct(
            "user_id",
            {
                "user_id": {"$in": active_ids},
                VISIBLE_FLAG: True,
            },
        )
        return [uid for uid in rows if uid]
    except Exception:
        return []


# ─────────────────────── Query fragments ───────────────────────

def public_profile_filter(extra: dict | None = None) -> dict:
    """
    Return a MongoDB query fragment that matches ONLY publicly visible
    lawyer profiles. Merge with additional filters via the `extra` dict.
    """
    q = {VISIBLE_FLAG: True}
    if extra:
        q.update(extra)
    return q


# ─────────────────────── Single-record checks ───────────────────────

def is_lawyer_publicly_visible(user_id) -> bool:
    """True if the given user has a publicly visible lawyer profile."""
    try:
        uid = ObjectId(str(user_id))
    except Exception:
        return False

    try:
        user = users_col().find_one(
            {"_id": uid, "user_type": "lawyer", "status": "active"},
            {"_id": 1},
        )
        if not user:
            return False

        profile = profiles_col().find_one(
            {"user_id": uid, VISIBLE_FLAG: True},
            {"_id": 1},
        )
        return bool(profile)
    except Exception:
        return False


def count_publicly_visible_lawyers() -> int:
    try:
        return profiles_col().count_documents({VISIBLE_FLAG: True})
    except Exception:
        return 0