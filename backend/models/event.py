"""Event model — SRS FR-137 → FR-139."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

EVENT_TYPES = ("workshop", "webinar", "seminar")
EVENT_MODES = ("virtual", "in_person", "hybrid")
EVENT_STATUSES = ("draft", "published", "cancelled", "completed")


def events_col():
    return get_collection(Collections.EVENTS)


# def create_event(
#     *,
#     title: str,
#     organizer_id,
#     event_type: str,
#     mode: str,
#     start_at,
#     end_at,
#     description: str | None = None,
#     venue: dict | None = None,
#     meeting_link: str | None = None,
#     capacity: int | None = None,
#     registration_deadline=None,
#     price_minor: int = 0,
#     is_free: bool = True,
# ) -> dict:
#     if event_type not in EVENT_TYPES:
#         raise ValueError("Invalid event_type.")
#     if mode not in EVENT_MODES:
#         raise ValueError("Invalid mode.")

#     doc = {
#         "_id": new_object_id(),
#         "title": title.strip(),
#         "description": description,
#         "organizer_id": ObjectId(str(organizer_id)),
#         "event_type": event_type,
#         "mode": mode,
#         "venue": venue,
#         "meeting_link": meeting_link,
#         "start_at": start_at,
#         "end_at": end_at,
#         "capacity": capacity,
#         "registration_deadline": registration_deadline,
#         "price_minor": price_minor,
#         "is_free": is_free,
#         "status": "draft",
#         "created_at": utcnow(),
#     }
#     events_col().insert_one(doc)
#     return doc


def create_event(
    *,
    title: str, organizer_id, event_type: str, mode: str,
    start_at, end_at, description: str | None = None,
    venue: dict | None = None, meeting_link: str | None = None,
    capacity: int | None = None, registration_deadline=None,
    price_minor: int = 0, is_free: bool = True,
    cover_image_url: str | None = None, tags: list = None,
    timezone: str = "Africa/Addis_Ababa", visibility: str = "public",
) -> dict:
    
    doc = {
        "_id": new_object_id(),
        "title": title.strip(),
        "description": description,
        "organizer_id": ObjectId(str(organizer_id)),
        "event_type": event_type,
        "mode": mode,
        "venue": venue,
        "meeting_link": meeting_link,
        "start_at": start_at,
        "end_at": end_at,
        "capacity": capacity,
        "registration_deadline": registration_deadline,
        "price_minor": price_minor,
        "is_free": is_free,
        "status": "draft",
        "cover_image_url": cover_image_url,
        "tags": tags or [],
        "timezone": timezone,
        "visibility": visibility,
        "created_at": utcnow(),
    }
    events_col().insert_one(doc)
    return doc


def find_event(event_id) -> dict | None:
    if not ObjectId.is_valid(str(event_id)):
        return None
    return events_col().find_one({"_id": ObjectId(str(event_id))})


def list_events(
    *, status: str | None = None, event_type: str | None = None,
    from_dt=None, to_dt=None, limit: int = 100,
    organizer_id: str = None,
) -> list[dict]:
    q: dict = {}
    if status:
        q["status"] = status
    if event_type:
        q["event_type"] = event_type
    if organizer_id:
        #Filter by the lawyer's ID
        q["organizer_id"] = ObjectId(organizer_id)

    if from_dt or to_dt:
        rng = {}
        if from_dt:
            rng["$gte"] = from_dt
        if to_dt:
            rng["$lte"] = to_dt
        q["start_at"] = rng
    return list(events_col().find(q).sort("start_at", 1).limit(limit))


def update_event(event_id, updates: dict) -> dict | None:
    if not ObjectId.is_valid(str(event_id)):
        return None
    updates = dict(updates)
    updates.pop("_id", None)
    events_col().update_one({"_id": ObjectId(str(event_id))}, {"$set": updates})
    return find_event(event_id)


def set_status(event_id, status: str) -> dict | None:
    if not ObjectId.is_valid(str(event_id)):
        return None
    if status not in EVENT_STATUSES:
        raise ValueError("Invalid status.")
    events_col().update_one(
        {"_id": ObjectId(str(event_id))}, {"$set": {"status": status}},
    )
    return find_event(event_id)