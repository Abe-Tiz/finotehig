"""Case notes — SRS FR-4."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def notes_col():
    return get_collection(Collections.CASE_NOTES)


def create_note(*, case_id, author_id, content: str,
                is_private: bool = False, attachments: list | None = None) -> dict:
    doc = {
        "_id": new_object_id(),
        "case_id": ObjectId(str(case_id)),
        "author_id": ObjectId(str(author_id)),
        "content": content,
        "is_private": is_private,
        "attachments": [ObjectId(str(a)) for a in (attachments or [])],
        "created_at": utcnow(),
        "updated_at": None,
    }
    notes_col().insert_one(doc)
    return doc


def list_notes(case_id, viewer_id=None, is_lawyer: bool = False) -> list[dict]:
    q = {"case_id": ObjectId(str(case_id))}
    if not is_lawyer:
        # Customers cannot see private notes (SRS FR-4)
        q["is_private"] = {"$ne": True}
    return list(notes_col().find(q).sort("created_at", -1))


def update_note(note_id, updates: dict) -> dict | None:
    updates = dict(updates)
    updates.pop("_id", None)
    updates["updated_at"] = utcnow()
    notes_col().update_one({"_id": ObjectId(str(note_id))}, {"$set": updates})
    return notes_col().find_one({"_id": ObjectId(str(note_id))})


def delete_note(note_id) -> None:
    notes_col().delete_one({"_id": ObjectId(str(note_id))})