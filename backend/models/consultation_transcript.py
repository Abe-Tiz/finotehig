"""Consultation transcripts — SRS FR-23 (with consent)."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def transcripts_col():
    return get_collection(Collections.CONSULTATION_TRANSCRIPTS)


def upsert_transcript(
    *,
    consultation_id,
    language: str,
    content: str,
    ai_summary: str | None = None,
    consent_given: bool = False,
) -> dict:
    doc = {
        "consultation_id": ObjectId(str(consultation_id)),
        "language": language,
        "content": content,
        "ai_summary": ai_summary,
        "consent_given": consent_given,
        "created_at": utcnow(),
    }
    transcripts_col().update_one(
        {"consultation_id": doc["consultation_id"]},
        {"$set": doc, "$setOnInsert": {"_id": new_object_id()}},
        upsert=True,
    )
    return transcripts_col().find_one({"consultation_id": doc["consultation_id"]})


def find_transcript(consultation_id) -> dict | None:
    return transcripts_col().find_one(
        {"consultation_id": ObjectId(str(consultation_id))}
    )