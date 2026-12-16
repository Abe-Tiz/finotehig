"""
Lawyer search & geo-ranking — SRS §3.11 (FR-102 → FR-114).
"""

from __future__ import annotations

from bson import ObjectId
from core.collections import Collections as C
from core.database import get_collection

from core.collections import Collections
from core.database import get_db, get_collection
from core.exceptions import ValidationError
from core.logger import get_logger
from core.platform_config import boolean as platform_bool, integer as platform_int, number as platform_number
from models.search_history import log_search
from services.geo_service import near_lawyers, point_in_service_radius, privacy_point

log = get_logger(__name__)


# ==================================================================
# Basic search — FR-105, FR-108
# ==================================================================
def search_lawyers(
    *,
    query: str | None = None,
    city: str | None = None,
    region: str | None = None,
    specialties: list[str] | None = None,
    languages: list[str] | None = None,
    service_modes: list[str] | None = None,
    min_rating: float | None = None,
    loyalty_tier: str | None = None,
    price_min: int | None = None,
    price_max: int | None = None,
    limit: int = 50,
    actor_id: str | None = None,
    include_approximate_location: bool = True,
    text_search: bool = False,
    available_only: bool = False, 
) -> list[dict]:
    q: dict = {}
    if platform_bool("lawyer_verification_required_for_search", False):
        q["is_verified"] = True
        q["is_publicly_visible"] = True
    if available_only:
    # Lawyers with at least one active availability slot
        lawyer_ids_with_slots = get_collection(C.AVAILABILITY_SLOTS).distinct(
            "lawyer_id", {"is_active": True}
        )
    # lawyer_id in availability_slots refers to user_id, not profile _id
    # so we filter by user_id
    q["user_id"] = {"$in": lawyer_ids_with_slots}

    if query:
        if text_search:
            q["$text"] = {"$search": query}
        else:
            q["$or"] = [
                {"bio": {"$regex": query, "$options": "i"}},
                {"specialties": {"$regex": query, "$options": "i"}},
            ]
    if city:
        q["practice_address.city"] = city
    if region:
        q["practice_address.region"] = region
    if specialties:
        q["specialties"] = {"$all": specialties}
    if languages:
        q["languages"] = {"$in": languages}
    if service_modes:
        q["service_modes"] = {"$in": service_modes}
    if min_rating is not None:
        q["rating_avg"] = {"$gte": min_rating}
    if loyalty_tier:
        q["loyalty_tier"] = loyalty_tier
    if price_min is not None or price_max is not None:
        rng = {}
        if price_min is not None:
            rng["$gte"] = price_min
        if price_max is not None:
            rng["$lte"] = price_max
        q["hourly_rate_minor"] = rng

    # Rank: rating_avg desc, profile_completeness desc, created_at desc
    cursor = (
        get_collection(Collections.LAWYER_PROFILES)
        .find(q)
        .sort([("rating_avg", -1), ("profile_completeness", -1), ("created_at", -1)])
        .limit(limit)
    )
    results = [_prepare_result(doc, include_approximate_location) for doc in cursor]

    if actor_id:
        log_search(
            user_id=actor_id, query=query or "",
            filters={
                "city": city, "region": region,
                "specialties": specialties, "languages": languages,
                "service_modes": service_modes,
                "min_rating": min_rating,
            },
            results_count=len(results),
        )
    return results


# ==================================================================
# Near-me search — FR-106
# ==================================================================
def search_near_me(
    *,
    latitude: float,
    longitude: float,
    radius_km: float | None = None,
    specialties: list[str] | None = None,
    languages: list[str] | None = None,
    service_modes: list[str] | None = None,
    min_rating: float | None = None,
    limit: int = 50,
    actor_id: str | None = None,
) -> list[dict]:
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise ValidationError("Invalid coordinates.")
    max_radius_km = platform_int("search_max_radius_km", 100, minimum=1, maximum=500)
    default_radius_km = platform_number("search_default_radius_km", 10, minimum=0.1, maximum=max_radius_km)
    radius_km = float(radius_km if radius_km is not None else default_radius_km)
    if radius_km <= 0 or radius_km > max_radius_km:
        raise ValidationError(f"radius_km must be between 0 and {max_radius_km}.")

    extra_match: dict = {}
    if specialties:
        extra_match["specialties"] = {"$all": specialties}
    if languages:
        extra_match["languages"] = {"$in": languages}
    if service_modes:
        extra_match["service_modes"] = {"$in": service_modes}
    if min_rating is not None:
        extra_match["rating_avg"] = {"$gte": min_rating}
    if platform_bool("lawyer_verification_required_for_search", False):
        extra_match["is_verified"] = True
        extra_match["is_publicly_visible"] = True

    raw = near_lawyers(
        longitude=longitude,
        latitude=latitude,
        radius_km=radius_km,
        extra_match=extra_match,
        limit=limit,
    )

    results = [_prepare_result(doc, include_approximate_location=True) for doc in raw]
    # Geo-rank: distance + rating + loyalty boost (SRS FR-109)
    results.sort(key=_geo_rank_score, reverse=True)

    if actor_id:
        log_search(
            user_id=actor_id, query="<near-me>",
            filters={"lat": latitude, "lon": longitude, "radius_km": radius_km},
            results_count=len(results),
        )
    return results


# ==================================================================
# Map view — FR-107
# ==================================================================
def map_view(
    *, south: float, west: float, north: float, east: float,
    limit: int = 200, include_approximate_location: bool = True,
) -> list[dict]:
    """Return lawyers within a bounding box (for map display)."""
    if south >= north or west >= east:
        raise ValidationError("Invalid bounding box.")
    q = {
        "gps_location": {
            "$geoWithin": {
                "$box": [[west, south], [east, north]]
            }
        }
    }
    cursor = (
        get_collection(Collections.LAWYER_PROFILES)
        .find(q)
        .limit(limit)
    )
    return [_prepare_result(doc, include_approximate_location) for doc in cursor]


# ==================================================================
# Service radius check — FR-113
# ==================================================================
def check_service_radius(*, lawyer_id: str, lat: float, lon: float) -> bool:
    doc = get_collection(Collections.LAWYER_PROFILES).find_one(
        {"user_id": ObjectId(str(lawyer_id))}
    )
    if not doc:
        return False
    if "in_person" not in (doc.get("service_modes") or []):
        return False
    return point_in_service_radius(
        doc.get("gps_location"), doc.get("service_radius_km") or 0, lat, lon
    )


# ==================================================================
# Ranking & privacy
# ==================================================================
def _geo_rank_score(doc: dict) -> float:
    """
    SRS FR-109: proximity + rating + loyalty tier + response rate.
    Lower distance → higher score; higher rating/tier → higher score.
    """
    distance = doc.get("distance_km") or 50
    rating = float(doc.get("rating_avg") or 0)
    response = float(doc.get("response_rate") or 0)
    tier_boost = {"platinum": 1.0, "gold": 0.7, "silver": 0.4, "bronze": 0.1}.get(
        (doc.get("loyalty_tier") or "").lower(), 0
    )
    # Inverse distance, ratings out of 5, response 0–1, tier 0–1
    proximity = max(0.0, 1.0 - (distance / 50.0))
    return (proximity * 0.45) + ((rating / 5.0) * 0.30) + (response * 0.15) + (tier_boost * 0.10)


def _prepare_result(doc: dict, include_approximate_location: bool) -> dict:
    """Return safe public view of a lawyer profile (NFR-16)."""
    out = {
        "id": str(doc["_id"]),
        "user_id": str(doc["user_id"]),
        "bio": doc.get("bio"),
        "specialties": doc.get("specialties") or [],
        "languages": doc.get("languages") or [],
        "service_modes": doc.get("service_modes") or [],
        "years_of_experience": doc.get("years_of_experience"),
        "hourly_rate_minor": doc.get("hourly_rate_minor"),
        "currency": doc.get("currency", "ETB"),
        "rating_avg": float(doc.get("rating_avg") or 0),
        "rating_count": doc.get("rating_count") or 0,
        "loyalty_tier": doc.get("loyalty_tier"),
        "response_rate": doc.get("response_rate"),
        "verification_status": doc.get("verification_status"),
        "practice_address": {
            "city": (doc.get("practice_address") or {}).get("city"),
            "region": (doc.get("practice_address") or {}).get("region"),
        },
    }
    if "distance_km" in doc:
        out["distance_km"] = doc["distance_km"]
    if include_approximate_location and doc.get("gps_location"):
        out["approximate_location"] = privacy_point(
            doc["gps_location"].get("coordinates") or []
        )
    return out
