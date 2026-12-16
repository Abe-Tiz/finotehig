"""
Lawyer professional profile — SRS §3.11 (FR-102 → FR-114).
Includes GPS pin, service modes, specialties, languages, rating cache.
"""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

SERVICE_MODES = ("in_person", "remote")


def lawyers_col():
    return get_collection(Collections.LAWYER_PROFILES)


def create_or_update_profile(*, user_id, data: dict) -> dict:
    """
    Upsert a lawyer profile. Called after lawyer registration.
    Required data: license_number.
    Optional: bar_registration_number, bar_association, years_of_experience,
              bio, specialties[], languages[], service_modes[],
              practice_address{...}, gps_location{type,coordinates},
              service_radius_km, hourly_rate_minor, currency.
    """
    now = utcnow()
    update = {**data, "updated_at": now}
    # Normalize service_modes
    if "service_modes" in update:
        modes = update["service_modes"]
        if not isinstance(modes, list):
            raise ValueError("service_modes must be a list")
        for m in modes:
            if m not in SERVICE_MODES:
                raise ValueError(f"Invalid service_mode: {m}")

    lawyers_col().update_one(
        {"user_id": ObjectId(str(user_id))},
        {
            "$set": update,
            "$setOnInsert": {
                "_id": new_object_id(),
                "user_id": ObjectId(str(user_id)),
                "rating_avg": None,
                "rating_count": 0,
                "loyalty_tier": None,
                "response_rate": None,
                "verification_status": "pending",
                "profile_completeness": 0,
                "created_at": now,
            },
        },
        upsert=True,
    )
    return lawyers_col().find_one({"user_id": ObjectId(str(user_id))})


def find_profile_by_user(user_id) -> dict | None:
    return lawyers_col().find_one({"user_id": ObjectId(str(user_id))})


def find_profile_by_id(profile_id) -> dict | None:
    return lawyers_col().find_one({"_id": ObjectId(str(profile_id))})


def update_verification(profile_id, status: str) -> None:
    lawyers_col().update_one(
        {"_id": ObjectId(str(profile_id))},
        {"$set": {"verification_status": status, "updated_at": utcnow()}},
    )


def update_rating_cache(profile_id, *, rating_avg: float, rating_count: int) -> None:
    lawyers_col().update_one(
        {"_id": ObjectId(str(profile_id))},
        {
            "$set": {
                "rating_avg": rating_avg,
                "rating_count": rating_count,
                "updated_at": utcnow(),
            }
        },
    )