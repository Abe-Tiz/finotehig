"""
Appointment model — SRS §3.2 (FR-10 → FR-18).
"""

from datetime import datetime

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from core.id_generator import generate_appointment_number
from models.base import new_object_id, utcnow

APPOINTMENT_STATUSES = (
    "pending", "confirmed", "in_progress", "rescheduled",
    "cancelled", "completed", "no_show",
)
APPOINTMENT_TYPES = ("in_person", "remote", "hybrid")


def appointments_col():
    return get_collection(Collections.APPOINTMENTS)


def create_appointment(
    *,
    lawyer_id,
    customer_id,
    appointment_type: str,
    scheduled_start: datetime,
    scheduled_end: datetime,
    case_id=None,
    consultation_id=None,
    location: dict | None = None,
    meeting_link: str | None = None,
    payment_required: bool = False,
    pilot_mode: bool = False,
    reason: str | None = None,
) -> dict:
    if appointment_type not in APPOINTMENT_TYPES:
        raise ValueError(f"Invalid appointment_type: {appointment_type}")
    if scheduled_end <= scheduled_start:
        raise ValueError("scheduled_end must be after scheduled_start")

    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "appointment_number": generate_appointment_number(),
        "lawyer_id": ObjectId(str(lawyer_id)),
        "customer_id": ObjectId(str(customer_id)),
        "case_id": ObjectId(str(case_id)) if case_id else None,
        "consultation_id": ObjectId(str(consultation_id)) if consultation_id else None,
        "appointment_type": appointment_type,
        "scheduled_start": scheduled_start,
        "scheduled_end": scheduled_end,
        "location": location,
        "meeting_link": meeting_link,
        "reason": reason,  # ★ Store reason
        "status": "pending",
        "payment_required": payment_required,
        "invoice_id": None,
        "pilot_mode": pilot_mode,
        "cancellation_reason": None,
        "cancelled_by": None,
        "extension_request": None, 
        "reminder_sent": False,
        "created_at": now,
        "updated_at": now,
    }
    appointments_col().insert_one(doc)
    return doc


def find_appointment(appointment_id) -> dict | None:
    return appointments_col().find_one({"_id": ObjectId(str(appointment_id))})


def find_conflicting(*, lawyer_id, start: datetime, end: datetime) -> dict | None:
    """Overlap check — SRS FR-12."""
    return appointments_col().find_one(
        {
            "lawyer_id": ObjectId(str(lawyer_id)),
            # ★ FIX: Added "completed" to the ignore list
            "status": {"$nin": ["cancelled", "no_show", "completed"]},
            "$or": [
                {"scheduled_start": {"$lt": end}, "scheduled_end": {"$gt": start}},
            ],
        }
    )


def list_appointments(*, lawyer_id=None, customer_id=None, status=None,
                      case_id=None, from_dt=None, to_dt=None) -> list[dict]:
    q: dict = {}
    if lawyer_id:
        q["lawyer_id"] = ObjectId(str(lawyer_id))
    if customer_id:
        q["customer_id"] = ObjectId(str(customer_id))
    if status and status.strip():
        q["status"] = status
    if case_id:
        q["case_id"] = ObjectId(str(case_id))
    if from_dt or to_dt:
        rng = {}
        if from_dt:
            rng["$gte"] = from_dt
        if to_dt:
            rng["$lte"] = to_dt
        q["scheduled_start"] = rng
    return list(appointments_col().find(q).sort("scheduled_start", 1))


def update_appointment(appointment_id, updates: dict) -> dict | None:
    updates = dict(updates)
    updates.pop("_id", None)
    updates.pop("appointment_number", None)
    updates["updated_at"] = utcnow()
    appointments_col().update_one({"_id": ObjectId(str(appointment_id))}, {"$set": updates})
    return find_appointment(appointment_id)


def confirm_appointment(appointment_id) -> dict | None:
    return update_appointment(appointment_id, {"status": "confirmed"})


def cancel_appointment(appointment_id, *, by_user_id, reason: str | None) -> dict | None:
    return update_appointment(
        appointment_id,
        {
            "status": "cancelled",
            "cancelled_by": ObjectId(str(by_user_id)),
            "cancellation_reason": reason,
        },
    )


def request_extension(appointment_id, requested_by, new_start, new_end, reason):
    """Request a new time for the appointment."""
    return update_appointment(appointment_id, {
        "extension_request": {
            "requested_by": ObjectId(str(requested_by)),
            "new_start": new_start,
            "new_end": new_end,
            "reason": reason,
            "status": "pending",
            "requested_at": utcnow()
        }
    })


def respond_to_extension(appointment_id, status):
    """Accept or Reject the extension request."""
    appt = find_appointment(appointment_id)
    if status == "accepted" and appt.get("extension_request"):
        return update_appointment(appointment_id, {
            "scheduled_start": appt["extension_request"]["new_start"],
            "scheduled_end": appt["extension_request"]["new_end"],
            "extension_request.status": "accepted"
        })
    return update_appointment(appointment_id, {"extension_request.status": status})