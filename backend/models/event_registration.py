"""Event registrations — SRS FR-138."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

REG_STATUSES = ("registered", "attended", "cancelled", "no_show")


def registrations_col():
    return get_collection(Collections.EVENT_REGISTRATIONS)


def create_registration(*, event_id, user_id, invoice_id=None) -> dict:
    doc = {
        "_id": new_object_id(),
        "event_id": ObjectId(str(event_id)),
        "user_id": ObjectId(str(user_id)),
        "status": "registered",
        "invoice_id": ObjectId(str(invoice_id)) if invoice_id else None,
        "registered_at": utcnow(),
        "attended_at": None,
    }
    registrations_col().update_one(
        {"event_id": doc["event_id"], "user_id": doc["user_id"]},
        {"$setOnInsert": doc}, upsert=True,
    )
    return registrations_col().find_one({
        "event_id": doc["event_id"], "user_id": doc["user_id"],
    })


def find_registration(event_id, user_id) -> dict | None:
    return registrations_col().find_one({
        "event_id": ObjectId(str(event_id)),
        "user_id": ObjectId(str(user_id)),
    })


def list_for_event(event_id) -> list[dict]:
    return list(registrations_col().find({"event_id": ObjectId(str(event_id))}))


def list_for_user(user_id) -> list[dict]:
    return list(registrations_col().find({"user_id": ObjectId(str(user_id))}))


def set_status(registration_id, status: str) -> dict | None:
    if status not in REG_STATUSES:
        raise ValueError("Invalid status.")
    update: dict = {"status": status}
    if status == "attended":
        update["attended_at"] = utcnow()
    registrations_col().update_one({"_id": ObjectId(str(registration_id))}, {"$set": update})
    return registrations_col().find_one({"_id": ObjectId(str(registration_id))})


def count_attendees(event_id) -> int:
    return registrations_col().count_documents({
        "event_id": ObjectId(str(event_id)),
        "status": {"$in": ["registered", "attended"]},
    })