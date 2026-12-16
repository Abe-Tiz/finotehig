"""Document shares — SRS FR-30, FR-32."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

SHARE_PERMISSIONS = ("view", "download", "edit")


def shares_col():
    return get_collection(Collections.DOCUMENT_SHARES)


def share_document(*, document_id, shared_with_user_id, permission: str,
                   shared_by, expires_at=None) -> dict:
    if permission not in SHARE_PERMISSIONS:
        raise ValueError(f"Invalid permission: {permission}")
    doc = {
        "_id": new_object_id(),
        "document_id": ObjectId(str(document_id)),
        "shared_with_user_id": ObjectId(str(shared_with_user_id)),
        "permission": permission,
        "expires_at": expires_at,
        "shared_by": ObjectId(str(shared_by)),
        "created_at": utcnow(),
    }
    shares_col().update_one(
        {
            "document_id": doc["document_id"],
            "shared_with_user_id": doc["shared_with_user_id"],
        },
        {"$set": doc},
        upsert=True,
    )
    return doc


def find_share(document_id, user_id) -> dict | None:
    return shares_col().find_one(
        {
            "document_id": ObjectId(str(document_id)),
            "shared_with_user_id": ObjectId(str(user_id)),
        }
    )


def revoke_share(document_id, user_id) -> None:
    shares_col().delete_one(
        {
            "document_id": ObjectId(str(document_id)),
            "shared_with_user_id": ObjectId(str(user_id)),
        }
    )


def shared_document_ids_for_user(user_id) -> list[ObjectId]:
    return [s["document_id"] for s in shares_col().find({"shared_with_user_id": ObjectId(str(user_id))})]



def list_shares(document_id) -> list[dict]:
    """Return all shares for a document."""
    return list(shares_col().find({"document_id": ObjectId(str(document_id))}))



def list_shares_with_users(document_id) -> list[dict]:
    """Return [{ _id, user_id: { _id, email, name }, permission, expires_at }]"""
    from models.user import find_by_id
    out = []
    for s in shares_col().find({"document_id": ObjectId(str(document_id))}):
        u = find_by_id(str(s["shared_with_user_id"]))
        out.append({
            "_id": str(s["_id"]),
            "user_id": {
                "_id": str(s["shared_with_user_id"]),
                "email": (u or {}).get("email"),
                "name": (u or {}).get("full_name") or (u or {}).get("name"),
            },
            "permission": s["permission"],
            "expires_at": s.get("expires_at"),
        })
    return out    