"""
User model — SRS §3.7 (FR-60 → FR-67).
Collection: users
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from bson import ObjectId
from pymongo.collection import Collection

from core.collections import Collections
from core.database import get_collection
from core.exceptions import PermissionDeniedError
from core.security import hash_password, verify_password
from models.base import new_object_id, serialize_doc, utcnow

USER_TYPES = ("lawyer", "customer", "admin", "support")
USER_STATUSES = ("pending", "active", "suspended", "deactivated")
KYC_STATUSES = ("none", "pending", "verified", "rejected")

SENSITIVE_FIELDS = ["password_hash", "mfa_secret"]


# ------------------------------------------------------------------
# Schema descriptor (used by migrations + validation)
# ------------------------------------------------------------------
USER_SCHEMA = {
    "bsonType": "object",
    "required": ["email", "phone", "password_hash", "full_name", "user_type", "status", "created_at"],
    "properties": {
        "_id": {"bsonType": "objectId"},
        "email": {"bsonType": "string"},
        "phone": {"bsonType": "string"},
        "password_hash": {"bsonType": "string"},
        "full_name": {"bsonType": "string"},
        "display_name": {"bsonType": ["string", "null"]},
        "preferred_language": {"enum": ["am", "en"]},
        "profile_photo_url": {"bsonType": ["string", "null"]},
        "user_type": {"enum": list(USER_TYPES)},
        "status": {"enum": list(USER_STATUSES)},
        "email_verified": {"bsonType": "bool"},
        "phone_verified": {"bsonType": "bool"},
        "mfa_enabled": {"bsonType": "bool"},
        "mfa_secret": {"bsonType": ["string", "null"]},
        "kyc_status": {"enum": list(KYC_STATUSES)},
        "kyc_tier": {"bsonType": "int", "minimum": 0, "maximum": 3},
        "last_login_at": {"bsonType": ["date", "null"]},
        "failed_login_attempts": {"bsonType": "int", "minimum": 0},
        "locked_until": {"bsonType": ["date", "null"]},
        "created_at": {"bsonType": "date"},
        "updated_at": {"bsonType": ["date", "null"]},
        "deleted_at": {"bsonType": ["date", "null"]},
    },
}


# ------------------------------------------------------------------
# Collection accessor
# ------------------------------------------------------------------
def users_col() -> Collection:
    return get_collection(Collections.USERS)


# ------------------------------------------------------------------
# Create
# ------------------------------------------------------------------
def create_user(
    *,
    email: str,
    phone: str,
    password: str,
    full_name: str,
    user_type: str,
    preferred_language: str = "en",
    display_name: Optional[str] = None,
) -> dict:
    """Insert a new user with hashed password. Returns the full document."""
    if user_type not in USER_TYPES:
        raise ValueError(f"Invalid user_type: {user_type}")

    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "email": email.strip().lower(),
        "phone": phone.strip(),
        "password_hash": hash_password(password),
        "full_name": full_name.strip(),
        "display_name": display_name or full_name.strip(),
        "preferred_language": preferred_language,
        "profile_photo_url": None,
        "user_type": user_type,
        "status": "pending",
        "email_verified": False,
        "phone_verified": False,
        "mfa_enabled": False,
        "mfa_secret": None,
        "kyc_status": "none",
        "kyc_tier": 0,
        "last_login_at": None,
        "failed_login_attempts": 0,
        "locked_until": None,
        "created_at": now,
        "updated_at": now,
        "deleted_at": None,
    }
    users_col().insert_one(doc)
    return doc


# ------------------------------------------------------------------
# Lookups
# ------------------------------------------------------------------
def find_by_id(user_id: str | ObjectId) -> Optional[dict]:
    oid = ObjectId(str(user_id))
    return users_col().find_one({"_id": oid, "deleted_at": None})


def find_by_email(email: str) -> Optional[dict]:
    return users_col().find_one({"email": email.strip().lower(), "deleted_at": None})


def find_by_phone(phone: str) -> Optional[dict]:
    return users_col().find_one({"phone": phone.strip(), "deleted_at": None})


def find_by_email_or_phone(identifier: str) -> Optional[dict]:
    ident = identifier.strip().lower()
    return users_col().find_one(
        {"$or": [{"email": ident}, {"phone": ident}], "deleted_at": None}
    )


# ------------------------------------------------------------------
# Update
# ------------------------------------------------------------------
def update_user(user_id: str | ObjectId, updates: dict) -> Optional[dict]:
    updates = dict(updates)
    updates.pop("_id", None)
    updates.pop("password_hash", None)  # password changes go through set_password
    updates["updated_at"] = utcnow()
    users_col().update_one({"_id": ObjectId(str(user_id))}, {"$set": updates})
    return find_by_id(user_id)


def set_password(user_id: str | ObjectId, new_password: str) -> None:
    users_col().update_one(
        {"_id": ObjectId(str(user_id))},
        {"$set": {"password_hash": hash_password(new_password), "updated_at": utcnow()}},
    )


def authenticate(identifier: str, password: str) -> Optional[dict]:
    """Verify credentials. Returns user doc on success."""
    user = find_by_email_or_phone(identifier)
    if not user:
        return None
    if not verify_password(password, user["password_hash"]):
        _register_failed_login(user["_id"])
        return None
    _clear_failed_login(user["_id"])
    return user


def _register_failed_login(user_id: ObjectId, max_attempts: int = 5) -> None:
    user = users_col().find_one({"_id": user_id}) or {}
    attempts = int(user.get("failed_login_attempts", 0)) + 1
    update: dict = {"failed_login_attempts": attempts, "updated_at": utcnow()}
    if attempts >= max_attempts and not user.get("is_system_admin"):
        update["status"] = "suspended"
    users_col().update_one({"_id": user_id}, {"$set": update})


def _clear_failed_login(user_id: ObjectId) -> None:
    users_col().update_one(
        {"_id": user_id},
        {"$set": {"failed_login_attempts": 0, "last_login_at": utcnow()}},
    )


def set_status(user_id: str | ObjectId, status: str) -> None:
    if status not in USER_STATUSES:
        raise ValueError(f"Invalid status: {status}")
    user = users_col().find_one({"_id": ObjectId(str(user_id))}, {"is_system_admin": 1, "system_admin_key": 1})
    if user and (user.get("is_system_admin") or user.get("system_admin_key") == "primary") and status != "active":
        raise PermissionDeniedError("The primary system administrator must remain active.")
    users_col().update_one(
        {"_id": ObjectId(str(user_id))},
        {"$set": {"status": status, "updated_at": utcnow()}},
    )


def soft_delete(user_id: str | ObjectId) -> None:
    user = users_col().find_one({"_id": ObjectId(str(user_id))}, {"is_system_admin": 1, "system_admin_key": 1})
    if user and (user.get("is_system_admin") or user.get("system_admin_key") == "primary"):
        raise PermissionDeniedError("The primary system administrator cannot be deleted.")
    users_col().update_one(
        {"_id": ObjectId(str(user_id))},
        {"$set": {"deleted_at": utcnow(), "status": "deactivated"}},
    )


# ------------------------------------------------------------------
# Serialization
# ------------------------------------------------------------------
def public_user(user: dict) -> dict:
    """Strip sensitive fields for API responses."""
    clean = {k: v for k, v in user.items() if k not in SENSITIVE_FIELDS}
    return serialize_doc(clean)



# ---------- List helper (used by admin service) ----------
def list_all(*, query: dict, projection: dict | None = None) -> list[dict]:
    projection = projection or {"password_hash": 0, "mfa_secret": 0}
    return list(users_col().find(query, projection))    
