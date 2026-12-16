"""Document version history — SRS FR-31."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def versions_col():
    return get_collection(Collections.DOCUMENT_VERSIONS)


def create_version(*, document_id, version_number: int, storage_url: str,
                   uploaded_by, file_size_bytes=None, checksum=None,
                   change_note=None) -> dict:
    doc = {
        "_id": new_object_id(),
        "document_id": ObjectId(str(document_id)),
        "version_number": version_number,
        "storage_url": storage_url,
        "file_size_bytes": file_size_bytes,
        "checksum": checksum,
        "uploaded_by": ObjectId(str(uploaded_by)),
        "change_note": change_note,
        "created_at": utcnow(),
    }
    versions_col().insert_one(doc)
    return doc


def list_versions(document_id) -> list[dict]:
    return list(
        versions_col()
        .find({"document_id": ObjectId(str(document_id))})
        .sort("version_number", -1)
    )