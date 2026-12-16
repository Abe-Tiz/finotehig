# backend/services/lawyer_service.py
"""
Public lawyer discovery — read-only.

Visibility is decided by `lawyer_verification_gate`, not by the
legacy `verification_status` string.
"""

from math import radians, cos, sin, asin, sqrt

from core.database import get_db
from core.public_helpers import to_object_id
from core.feature_flags import is_payments_enabled, SCOPE_GLOBAL 
from core.platform_config import integer as platform_int, number as platform_number
from services.geo_service import privacy_point
from .lawyer_verification_gate import (
    active_lawyer_user_ids,
    publicly_visible_lawyer_user_ids,
    VISIBLE_FLAG,
)


PROFILE_PROJECTION = {
    "_id": 1, "user_id": 1, "bio": 1, "specialties": 1, "languages": 1,
    "service_modes": 1, "years_of_experience": 1, "practice_address": 1,
    "gps_location": 1, "service_radius_km": 1, "hourly_rate_minor": 1,
    "currency": 1, "rating_avg": 1, "rating_count": 1, "loyalty_tier": 1,
    VISIBLE_FLAG: 1, "is_verified": 1, "verification_status": 1, "created_at": 1,
}

USER_PROJECTION = {
    "_id": 1, "full_name": 1, "display_name": 1, "profile_photo_url": 1,
    "user_type": 1, "status": 1,
}


def _haversine_km(lat1, lon1, lat2, lon2):
    R = 6371.0
    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)
    a = (sin(dlat / 2) ** 2
         + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2)
    return 2 * R * asin(sqrt(a))


def _lawyer_ids_with_slots(service_modes=None):
    try:
        db = get_db()
        q = {}
        if service_modes:
            q["appointment_type"] = {"$in": list(service_modes)}
        return [to_object_id(i) for i in
                db.appointments_availability.distinct("lawyer_id", q) if i]
    except Exception:
        return []


def _merge(profile, user):
    if not profile or not user:
        return None
    gps = (profile.get("gps_location") or {}).get("coordinates") or []
    approx = privacy_point(gps) if len(gps) == 2 else None

    #  Check global payment toggle state
    payments_live = is_payments_enabled(SCOPE_GLOBAL)

    return {
        "_id":                  str(profile.get("_id")),
        "id":                   str(profile.get("user_id")),
        "user_id":              str(profile.get("user_id")),
        "full_name":            user.get("full_name") or user.get("display_name") or "Lawyer",
        "display_name":         user.get("display_name"),
        "avatar_url":           user.get("profile_photo_url"),
        "is_verified":          bool(profile.get("is_verified")),
        "is_publicly_visible":  bool(profile.get(VISIBLE_FLAG)),
        "verification_status":  profile.get("verification_status"),
        "bio":                  profile.get("bio"),
        "specialties":          profile.get("specialties") or [],
        "languages":            profile.get("languages") or [],
        "service_modes":        profile.get("service_modes") or [],
        "years_of_experience":  profile.get("years_of_experience"),
        "practice_address":     profile.get("practice_address"),
        "approximate_location": approx,
        "service_radius_km":    profile.get("service_radius_km") if profile.get("service_radius_km") is not None else platform_int("lawyer_service_radius_default_km", 15, minimum=0, maximum=200),
        "hourly_rate_minor":    profile.get("hourly_rate_minor"),
        "currency":             profile.get("currency") or "ETB",
        "rating_avg":           profile.get("rating_avg"),
        "rating_count":         profile.get("rating_count") or 0,
        "loyalty_tier":         profile.get("loyalty_tier"),
        "created_at":           profile.get("created_at"),
        #  Inject Pilot Mode flag directly into the payload
        "is_free_pilot":        not payments_live,
    }


def _hydrate(profiles, allowed_user_ids):
    if not profiles:
        return []
    db = get_db()
    allowed = set(allowed_user_ids)
    ids = [p.get("user_id") for p in profiles if p.get("user_id") in allowed]
    if not ids:
        return []

    users = list(db.users.find(
        {"_id": {"$in": ids}, "status": "active", "user_type": "lawyer"},
        USER_PROJECTION,
    ))
    by_id = {u["_id"]: u for u in users}

    out = []
    for p in profiles:
        u = by_id.get(p.get("user_id"))
        merged = _merge(p, u)
        if merged:
            out.append(merged)
    return out


# ─────────────────────── search ───────────────────────

def search_lawyers(
    query=None, city=None, region=None,
    specialties=None, languages=None, service_modes=None,
    min_rating=None, loyalty_tier=None,
    price_min=None, price_max=None,
    limit=50, text_search=False, available_only=False,
    include_pending=False,
):
    """
    Public listing. By default only returns publicly visible lawyers.
    Pass include_pending=True for admin-style listings.
    """
    db = get_db()

    if include_pending:
        active_ids = active_lawyer_user_ids()
    else:
        active_ids = publicly_visible_lawyer_user_ids()

    if not active_ids:
        return []

    q = {"user_id": {"$in": active_ids}}

    if query:
        q["$or"] = [
            {"bio":         {"$regex": query, "$options": "i"}},
            {"specialties": {"$regex": query, "$options": "i"}},
        ]
    if city:
        q["practice_address.city"] = {"$regex": f"^{city}$", "$options": "i"}
    if region:
        q["practice_address.region"] = {"$regex": f"^{region}$", "$options": "i"}
    if specialties:
        q["specialties"] = {"$in": list(specialties)}
    if languages:
        q["languages"] = {"$in": list(languages)}
    if service_modes:
        q["service_modes"] = {"$in": list(service_modes)}
    if min_rating is not None:
        q["rating_avg"] = {"$gte": float(min_rating)}
    if loyalty_tier:
        q["loyalty_tier"] = loyalty_tier

    price_q = {}
    if price_min is not None: price_q["$gte"] = int(price_min)
    if price_max is not None: price_q["$lte"] = int(price_max)
    if price_q:
        q["hourly_rate_minor"] = price_q

    if available_only:
        slots_ids = _lawyer_ids_with_slots(service_modes)
        if slots_ids:
            allowed = set(active_ids) & set(slots_ids)
            q["user_id"] = {"$in": list(allowed)}
        else:
            return []

    try:
        cursor = (
            db.lawyer_profiles
              .find(q, PROFILE_PROJECTION)
              .sort([("rating_avg", -1), ("rating_count", -1)])
              .limit(int(limit or 50))
        )
        return _hydrate(list(cursor), active_ids)
    except Exception:
        return []


def search_map(south=None, west=None, north=None, east=None,
               specialties=None, languages=None, min_rating=None,
               limit=200, include_pending=False):
    db = get_db()
    active_ids = active_lawyer_user_ids() if include_pending else publicly_visible_lawyer_user_ids()
    if not active_ids:
        return []

    try:
        south = float(south); west = float(west)
        north = float(north); east = float(east)
    except (TypeError, ValueError):
        return []
    if south > north or west > east:
        return []

    q = {
        "user_id": {"$in": active_ids},
        "gps_location": {"$geoWithin": {"$box": [[west, south], [east, north]]}},
    }
    if specialties: q["specialties"] = {"$in": list(specialties)}
    if languages:   q["languages"]   = {"$in": list(languages)}
    if min_rating is not None: q["rating_avg"] = {"$gte": float(min_rating)}

    try:
        cursor = db.lawyer_profiles.find(q, PROFILE_PROJECTION).limit(int(limit or 200))
        return _hydrate(list(cursor), active_ids)
    except Exception:
        return []


def search_near_me(latitude, longitude, radius_km=None,
                   specialties=None, languages=None, service_modes=None,
                   min_rating=None, limit=100, include_pending=False):
    db = get_db()
    max_radius = platform_int("search_max_radius_km", 100, minimum=1, maximum=500)
    default_radius = platform_number("search_default_radius_km", 10, minimum=0.1, maximum=max_radius)
    radius_km = default_radius if radius_km is None else radius_km
    try:
        radius_km = float(radius_km)
    except (TypeError, ValueError):
        return []
    if radius_km <= 0 or radius_km > max_radius:
        return []

    active_ids = active_lawyer_user_ids() if include_pending else publicly_visible_lawyer_user_ids()
    if not active_ids:
        return []

    try:
        lat = float(latitude); lon = float(longitude)
    except (TypeError, ValueError):
        return []
    radius = float(radius_km)

    q = {
        "user_id": {"$in": active_ids},
        "gps_location": {
            "$near": {
                "$geometry": {"type": "Point", "coordinates": [lon, lat]},
                "$maxDistance": radius * 1000,
            }
        },
    }
    if specialties:   q["specialties"] = {"$in": list(specialties)}
    if languages:     q["languages"]   = {"$in": list(languages)}
    if service_modes: q["service_modes"] = {"$in": list(service_modes)}
    if min_rating is not None: q["rating_avg"] = {"$gte": float(min_rating)}

    try:
        profiles = list(db.lawyer_profiles.find(q, PROFILE_PROJECTION).limit(int(limit or 100)))
    except Exception:
        return []

    hydrated = _hydrate(profiles, active_ids)
    for h, p in zip(hydrated, profiles):
        coords = (p.get("gps_location") or {}).get("coordinates") or []
        if len(coords) == 2:
            h["distance_km"] = round(_haversine_km(lat, lon, coords[1], coords[0]), 2)
    hydrated.sort(key=lambda x: x.get("distance_km", 9999))
    return hydrated


def get_lawyer(lawyer_id):
    """Single public profile — visible only if the flag is true."""
    if not lawyer_id:
        return None
    db = get_db()
    try:
        oid = to_object_id(lawyer_id)

        profile = db.lawyer_profiles.find_one(
            {
                "$or": [{"user_id": oid}, {"_id": oid}],
                VISIBLE_FLAG: True,
            },
            PROFILE_PROJECTION,
        )
        if not profile:
            return None

        user = db.users.find_one(
            {
                "_id": profile.get("user_id"),
                "status": "active",
                "user_type": "lawyer",
            },
            USER_PROJECTION,
        )
        if not user:
            return None

        return _merge(profile, user)
    except Exception:
        return None


def list_specialties():
    """Distinct specialties across publicly visible lawyers only."""
    try:
        db = get_db()
        visible_ids = publicly_visible_lawyer_user_ids()
        if not visible_ids:
            return []

        rows = db.lawyer_profiles.aggregate([
            {"$match": {
                "user_id": {"$in": visible_ids},
                "specialties": {"$exists": True, "$ne": []},
            }},
            {"$unwind": "$specialties"},
            {"$group": {"_id": "$specialties"}},
            {"$sort": {"_id": 1}},
        ])

        values = [r["_id"] for r in rows if r.get("_id")]
        seen = set()
        out = []
        for v in values:
            key = v.strip().lower()
            if key not in seen:
                seen.add(key)
                out.append(v.strip())
        return out
    except Exception:
        return []
