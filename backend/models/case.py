"""
Case model — SRS §3.1 (FR-1 → FR-9).
"""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from core.id_generator import generate_case_number
from models.base import new_object_id, utcnow

CASE_STATUSES = ("open", "in_progress", "on_hold", "closed", "archived")
CASE_PRIORITIES = ("low", "medium", "high", "urgent")


def cases_col():
    return get_collection(Collections.CASES)


def create_case(
    *,
    title: str,
    description: str | None,
    lawyer_id,
    customer_id,
    category_id=None,
    tags: list[str] | None = None,
    priority: str = "medium",
    pilot_mode: bool = False,
    created_by=None,
) -> dict:
    if priority not in CASE_PRIORITIES:
        raise ValueError(f"Invalid priority: {priority}")
    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "case_number": generate_case_number(),
        "title": title.strip(),
        "description": description,
        "lawyer_id": ObjectId(str(lawyer_id)),
        "customer_id": ObjectId(str(customer_id)),
        "category_id": ObjectId(str(category_id)) if category_id else None,
        "tags": tags or [],
        "status": "open",
        "priority": priority,
        "opened_at": now,
        "closed_at": None,
        "pilot_mode": pilot_mode,
        "created_by": ObjectId(str(created_by or lawyer_id)),
        "created_at": now,
        "updated_at": now,
        "deleted_at": None,
    }
    cases_col().insert_one(doc)
    return doc


from core.objectid import to_object_id

def find_case(case_id):
    return cases_col().find_one({
        "_id": to_object_id(case_id, field="case_id"),
        "deleted_at": None,
    })

def find_case_by_number(case_number: str) -> dict | None:
    return cases_col().find_one({"case_number": case_number, "deleted_at": None})

def find_cases_by_ids(ids: list) -> list[dict]:
    """Batch-fetch non-deleted cases by a list of ids (str or ObjectId)."""
    if not ids:
        return []

    oids = []
    for i in ids:
        try:
            oids.append(to_object_id(i, field="case_id"))
        except Exception:
            continue

    if not oids:
        return []

    return list(cases_col().find({
        "_id": {"$in": oids},
        "deleted_at": None,
    }))


def list_cases(*, lawyer_id=None, customer_id=None, status=None,
               category_id=None, tags=None, search=None) -> list[dict]:
    q: dict = {"deleted_at": None}
    if lawyer_id:
        q["lawyer_id"] = ObjectId(str(lawyer_id))
    if customer_id:
        q["customer_id"] = ObjectId(str(customer_id))
    if status:
        q["status"] = status
    if category_id:
        q["category_id"] = ObjectId(str(category_id))
    if tags:
        q["tags"] = {"$in": tags}
    if search:
        q["$or"] = [
            {"case_number": {"$regex": search, "$options": "i"}},
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
        ]
    return list(cases_col().find(q).sort("created_at", -1))


def update_case(case_id, updates: dict) -> dict | None:
    updates = dict(updates)
    updates.pop("_id", None)
    updates.pop("case_number", None)  # immutable
    if "category_id" in updates and updates["category_id"]:
        updates["category_id"] = ObjectId(str(updates["category_id"]))
    updates["updated_at"] = utcnow()
    cases_col().update_one({"_id": ObjectId(str(case_id))}, {"$set": updates})
    return find_case(case_id)


def close_case(case_id) -> dict | None:
    now = utcnow()
    cases_col().update_one(
        {"_id": ObjectId(str(case_id))},
        {"$set": {"status": "closed", "closed_at": now, "updated_at": now}},
    )
    return find_case(case_id)


def archive_case(case_id) -> dict | None:
    cases_col().update_one(
        {"_id": ObjectId(str(case_id))},
        {"$set": {"status": "archived", "updated_at": utcnow()}},
    )
    return find_case(case_id)


def soft_delete_case(case_id) -> None:
    cases_col().update_one(
        {"_id": ObjectId(str(case_id))},
        {"$set": {"deleted_at": utcnow()}},
    )