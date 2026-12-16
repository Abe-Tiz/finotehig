"""Documents — SRS §3.4 (FR-27 → FR-34)."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def documents_col():
    return get_collection(Collections.DOCUMENTS)


def create_document(
    *,
    owner_id,
    file_name: str,
    file_type: str,
    file_size_bytes: int,
    storage_url: str,
    checksum: str,
    case_id=None,
    folder_id=None,
    metadata_tags: list[str] | None = None,
    encryption_nonce=None,
) -> dict:
    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "owner_id": ObjectId(str(owner_id)),
        "case_id": ObjectId(str(case_id)) if case_id else None,
        "folder_id": ObjectId(str(folder_id)) if folder_id else None,
        "file_name": file_name,
        "file_type": file_type,
        "file_size_bytes": file_size_bytes,
        "storage_url": storage_url,
        "encryption_key_ref": None,
        "encryption_nonce": encryption_nonce,  
        "checksum": checksum,
        "current_version": 1,
        "metadata_tags": metadata_tags or [],
        "ai_analysis_id": None,
        "is_deleted": False,
        "created_at": now,
        "updated_at": now,
    }
    documents_col().insert_one(doc)
    return doc


def find_document(document_id) -> dict | None:
    return documents_col().find_one({"_id": ObjectId(str(document_id)), "is_deleted": False})


def list_documents(*, owner_id=None, case_id=None, folder_id=None,
                   tags=None, search=None, accessible_ids=None) -> list[dict]:
    q: dict = {"is_deleted": False}
    if owner_id:
        q["owner_id"] = ObjectId(str(owner_id))
    if case_id:
        q["case_id"] = ObjectId(str(case_id))
    if folder_id:
        q["folder_id"] = ObjectId(str(folder_id))
    if tags:
        q["metadata_tags"] = {"$in": tags}
    if search:
        q["file_name"] = {"$regex": search, "$options": "i"}
    if accessible_ids is not None:
        q["_id"] = {"$in": accessible_ids}
    return list(documents_col().find(q).sort("created_at", -1))


def bump_version(document_id) -> dict | None:
    documents_col().update_one(
        {"_id": ObjectId(str(document_id))},
        {"$inc": {"current_version": 1}, "$set": {"updated_at": utcnow()}},
    )
    return find_document(document_id)


def soft_delete_document(document_id) -> None:
    documents_col().update_one(
        {"_id": ObjectId(str(document_id))},
        {"$set": {"is_deleted": True, "updated_at": utcnow()}},
    )