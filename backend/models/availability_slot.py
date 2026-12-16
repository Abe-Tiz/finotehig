"""Lawyer availability — SRS FR-10."""
from bson import ObjectId
from datetime import datetime, timezone, timedelta
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

APPOINTMENT_TYPES = ("in_person", "remote", "hybrid")

def slots_col():
    return get_collection(Collections.AVAILABILITY_SLOTS)

def create_slot(*, lawyer_id, day_of_week: int, start_time: str, end_time: str,
                slot_duration_min: int = 30, appointment_type: str = "in_person",
                effective_from=None, effective_to=None) -> dict:
    if not (0 <= day_of_week <= 6):
        raise ValueError("day_of_week must be 0–6")
    if appointment_type not in APPOINTMENT_TYPES:
        raise ValueError(f"Invalid appointment_type: {appointment_type}")
    
    doc = {
        "_id": new_object_id(),
        "lawyer_id": ObjectId(str(lawyer_id)),
        "day_of_week": day_of_week,
        "start_time": start_time,
        "end_time": end_time,
        "slot_duration_min": slot_duration_min,
        "appointment_type": appointment_type,
        "is_active": True,
        "lock_until": None,
        "locked_by": None,
        "effective_from": effective_from,
        "effective_to": effective_to,
        "created_at": utcnow(),
    }
    slots_col().insert_one(doc)
    return doc

def list_slots(lawyer_id, active_only: bool = True) -> list[dict]:
    q = {"lawyer_id": ObjectId(str(lawyer_id))}
    if active_only:
        q["is_active"] = True
    return list(slots_col().find(q).sort([("day_of_week", 1), ("start_time", 1)]))

def update_slot(slot_id, updates: dict) -> dict | None:
    """Update a slot's properties (e.g., change times or duration)."""
    updates = dict(updates)
    updates.pop("_id", None)
    updates["updated_at"] = utcnow()
    
    slots_col().update_one(
        {"_id": ObjectId(str(slot_id))}, 
        {"$set": updates}
    )
    return slots_col().find_one({"_id": ObjectId(str(slot_id))})

def delete_slot(slot_id) -> None:
    """Soft delete to preserve historical appointments."""
    slots_col().update_one(
        {"_id": ObjectId(str(slot_id))}, 
        {"$set": {"is_active": False, "deleted_at": utcnow()}}
    )

def lock_slot(lawyer_id, day_of_week, start_time, customer_id) -> bool:
    """Lock a slot for 10 mins while the customer completes checkout."""
    now = datetime.now(timezone.utc)
    result = slots_col().update_one(
        {
            "lawyer_id": ObjectId(str(lawyer_id)),
            "day_of_week": int(day_of_week),
            "start_time": start_time,
            "$or": [{"lock_until": None}, {"lock_until": {"$lt": now}}]
        },
        {"$set": {"lock_until": now + timedelta(minutes=10), "locked_by": ObjectId(str(customer_id))}}
    )
    return result.modified_count > 0