"""Service offerings — SRS FR-149 → FR-153."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

PRICING_TYPES = ("fixed", "variable", "hourly")


def offerings_col():
    return get_collection(Collections.SERVICE_OFFERINGS)


def create_offering(
    *, lawyer_id, title: str, pricing_type: str,
    price_minor: int, currency: str = "ETB",
    description: str | None = None, category_id=None,
    lead_time_days: int | None = None,
    deliverable_template_url: str | None = None,
    terms_of_service: str | None = None,
) -> dict:
    if pricing_type not in PRICING_TYPES:
        raise ValueError("Invalid pricing_type.")
    doc = {
        "_id": new_object_id(),
        "lawyer_id": ObjectId(str(lawyer_id)),
        "title": title.strip(),
        "description": description,
        "category_id": ObjectId(str(category_id)) if category_id else None,
        "pricing_type": pricing_type,
        "price_minor": int(price_minor),
        "currency": currency,
        "lead_time_days": lead_time_days,
        "deliverable_template_url": deliverable_template_url,
        "terms_of_service": terms_of_service,
        "is_active": True,
        "created_at": utcnow(),
        "updated_at": utcnow(),
    }
    offerings_col().insert_one(doc)
    return doc


def find_offering(oid) -> dict | None:
    return offerings_col().find_one({"_id": ObjectId(str(oid))})


def list_offerings(
    *, lawyer_id=None, category_id=None, active_only=True, search=None,
    limit: int = 200,
) -> list[dict]:
    q: dict = {}
    if lawyer_id:
        q["lawyer_id"] = ObjectId(str(lawyer_id))
    if category_id:
        q["category_id"] = ObjectId(str(category_id))
    if active_only:
        q["is_active"] = True
    if search:
        q["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
        ]
    return list(offerings_col().find(q).sort("created_at", -1).limit(limit))


def update_offering(oid, updates: dict) -> dict | None:
    updates = dict(updates)
    updates.pop("_id", None)
    updates["updated_at"] = utcnow()
    offerings_col().update_one({"_id": ObjectId(str(oid))}, {"$set": updates})
    return find_offering(oid)


def soft_delete(oid) -> None:
    offerings_col().update_one(
        {"_id": ObjectId(str(oid))},
        {"$set": {"is_active": False, "updated_at": utcnow()}},
    )