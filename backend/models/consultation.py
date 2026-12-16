"""
Consultation model — SRS §3.3.
"""
from datetime import datetime
from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from core.id_generator import generate_appointment_number # Reusing your existing generator
from models.base import new_object_id, utcnow

CONSULTATION_MODES = ("chat", "voice", "video")
CONSULTATION_STATUSES = ("requested", "accepted", "declined", "in_progress", "completed", "cancelled")

def consultations_col():
    return get_collection(Collections.CONSULTATIONS)

def messages_col():
    return get_collection(Collections.CONSULTATION_MESSAGES)

def create_consultation(
    *, customer_id, lawyer_id, mode: str, fee_minor: int = 0,
    case_id=None, scheduled_start=None, pilot_mode=False, topic=None
) -> dict:
    if mode not in CONSULTATION_MODES:
        raise ValueError(f"Invalid mode: {mode}")

    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "consultation_number": generate_appointment_number(),
        "customer_id": ObjectId(str(customer_id)),
        "lawyer_id": ObjectId(str(lawyer_id)),
        "case_id": ObjectId(str(case_id)) if case_id else None,
        "mode": mode,
        "fee_minor": fee_minor,
        "topic": topic,
        "status": "requested",
        "scheduled_start": scheduled_start,
        "pilot_mode": pilot_mode,
        "payment_required": not pilot_mode and fee_minor > 0,
        "invoice_id": None,
        "started_at": None,
        "ended_at": None,
        "created_at": now,
        "updated_at": now,
    }
    consultations_col().insert_one(doc)
    return doc

def find_consultation(consultation_id) -> dict | None:
    return consultations_col().find_one({"_id": ObjectId(str(consultation_id))})

def list_consultations(*, customer_id=None, lawyer_id=None, status=None, case_id=None) -> list[dict]:
    q = {}
    if customer_id: q["customer_id"] = ObjectId(str(customer_id))
    if lawyer_id: q["lawyer_id"] = ObjectId(str(lawyer_id))
    if status: q["status"] = status
    if case_id: q["case_id"] = ObjectId(str(case_id))
    return list(consultations_col().find(q).sort("created_at", -1))


def update_consultation(consultation_id, updates: dict) -> dict | None:
    updates = dict(updates)
    updates["updated_at"] = utcnow()
    consultations_col().update_one({"_id": ObjectId(str(consultation_id))}, {"$set": updates})
    return find_consultation(consultation_id)

def add_message(*, consultation_id, sender_id, content, message_type="text") -> dict:
    msg = {
        "_id": new_object_id(),
        "consultation_id": ObjectId(str(consultation_id)),
        "sender_id": ObjectId(str(sender_id)),
        "content": content,
        "message_type": message_type,
        "created_at": utcnow(),
    }
    messages_col().insert_one(msg)
    return msg