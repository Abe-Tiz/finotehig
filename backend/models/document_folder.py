"""Document folders — SRS FR-29."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow
from bson.errors import InvalidId


def folders_col():
    return get_collection(Collections.DOCUMENT_FOLDERS)


def create_folder(*, owner_id, name: str, case_id=None, parent_folder_id=None) -> dict:
    doc = {
        "_id": new_object_id(),
        "owner_id": ObjectId(str(owner_id)),
        "case_id": ObjectId(str(case_id)) if case_id else None,
        "name": name.strip(),
        "parent_folder_id": ObjectId(str(parent_folder_id)) if parent_folder_id else None,
        "is_deleted": False, 
        "created_at": utcnow(),
    }
    folders_col().insert_one(doc)
    return doc


def list_folders(owner_id, case_id=None) -> list[dict]:
    q = {
        "owner_id": ObjectId(str(owner_id)),
        "is_deleted": False,
    }
    if case_id:
        q["case_id"] = ObjectId(str(case_id))
    return list(folders_col().find(q).sort("name", 1))


def folders_col():
    return get_collection(Collections.DOCUMENT_FOLDERS)


def find_folder(folder_id):
    try:
        oid = ObjectId(str(folder_id))
    except (InvalidId, TypeError):
        return None
    return folders_col().find_one({"_id": oid, "is_deleted": False})


def has_children(folder_id):
    try:
        oid = ObjectId(str(folder_id))
    except (InvalidId, TypeError):
        return False
    return folders_col().count_documents(
        {"parent_folder_id": oid, "is_deleted": False}
    ) > 0


def has_documents(folder_id):
    from models.document import documents_col
    try:
        oid = ObjectId(str(folder_id))
    except (InvalidId, TypeError):
        return False
    return documents_col().count_documents(
        {"folder_id": oid, "is_deleted": False}
    ) > 0


def soft_delete_folder(folder_id, *, deleted_by):
    from models.base import utcnow
    try:
        oid = ObjectId(str(folder_id))
    except (InvalidId, TypeError):
        return False
    result = folders_col().update_one(
        {"_id": oid, "is_deleted": False},
        {"$set": {
            "is_deleted": True,
            "deleted_at": utcnow(),
            "deleted_by": ObjectId(str(deleted_by)),
        }},
    )
    return result.modified_count == 1