# backend/api/v1/lawyer_routes.py
"""Lawyer profile routes — SRS §3.11, §3.17."""

from bson import ObjectId
from flask import Blueprint, g, request

from core.collections import Collections
from core.database import get_collection
from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import success
from core.platform_config import integer as platform_int
from models.base import utcnow
import logging
from services.loyalty_service import get_public_tier_badge 


log = logging.getLogger(__name__)


bp = Blueprint("lawyers", __name__)


def profiles_col():
    return get_collection(Collections.LAWYER_PROFILES)


def users_col():
    return get_collection(Collections.USERS)


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


def _recompute(user_id):
    try:
        from services.lawyer_verification_service import evaluate_lawyer_verification
        evaluate_lawyer_verification(user_id)
    except Exception:
        pass


# ────────────────────────────── Profile ──────────────────────────────

@bp.post("/profile")
@require_permission("lawyer.profile.update")
def upsert_profile():
    body = _json()
    uid = ObjectId(str(g.current_user["id"]))

    allowed = [
        "license_number", "bio", "specialties", "languages",
        "service_modes", "practice_address", "gps_location",
        "service_radius_km", "hourly_rate_minor", "currency",
    ]
    payload = {k: body[k] for k in allowed if k in body}
    if not payload:
        raise ValidationError("No fields to update.")

    if isinstance(payload.get("practice_address"), dict):
        payload["practice_address"] = {
            k: (v or "").strip() for k, v in payload["practice_address"].items()
        }

    now = utcnow()
    profiles_col().update_one(
        {"user_id": uid},
        {
            "$set": {**payload, "updated_at": now},
            "$setOnInsert": {
                "user_id": uid,
                "created_at": now,
                "is_verified": False,
                "is_publicly_visible": False,
                "service_radius_km": platform_int("lawyer_service_radius_default_km", 15, minimum=0, maximum=200),
            },
        },
        upsert=True,
    )

    mirror = {k: payload[k] for k in ("license_number",) if k in payload}
    if mirror:
        users_col().update_one({"_id": uid}, {"$set": {**mirror, "updated_at": now}})

    _recompute(g.current_user["id"])

    doc = profiles_col().find_one({"user_id": uid}) or {}
    doc["_id"] = str(doc.get("_id", ""))
    doc["user_id"] = str(doc.get("user_id", ""))
    return success(doc, message="Profile saved.")


@bp.get("/profile/me")
@require_permission("lawyer.profile.read")
def get_my_profile():
    uid = ObjectId(str(g.current_user["id"]))
    doc = profiles_col().find_one({"user_id": uid})
    if not doc:
        return success({
            "user_id": str(uid),
            "license_number": "",
            "bio": "",
            "specialties": [],
            "languages": [],
            "service_modes": [],
            "practice_address": {},
            "gps_location": None,
            "service_radius_km": platform_int("lawyer_service_radius_default_km", 15, minimum=0, maximum=200),
            "hourly_rate_minor": 0,
            "currency": "ETB",
            "is_verified": False,
            "is_publicly_visible": False,
        })

    doc["_id"] = str(doc["_id"])
    doc["user_id"] = str(doc["user_id"])
    doc.setdefault("service_radius_km", platform_int("lawyer_service_radius_default_km", 15, minimum=0, maximum=200))
    return success(doc)


@bp.get("/profile/me/status")
@require_permission("lawyer.profile.read")
def get_my_status():
    from services.lawyer_verification_service import evaluate_lawyer_verification
    state = evaluate_lawyer_verification(g.current_user["id"]) or {}

    state.setdefault("kyc_status", "none")
    state.setdefault("credential_status", "none")
    state.setdefault("profile_completeness", 0)
    state.setdefault("profile_missing_fields", [])
    state.setdefault("profile_per_field", {})
    state.setdefault("verified_credential_count", 0)
    state.setdefault("pending_credential_count", 0)
    state.setdefault("is_verified", False)
    state.setdefault("is_publicly_visible", False)

    return success(state)


# ────────────────────────────── Location ──────────────────────────────

@bp.post("/profile/location")
@require_permission("lawyer.profile.update")
def set_location():
    body = _json()
    lat, lng = body.get("lat"), body.get("lng")
    if lat is None or lng is None:
        raise ValidationError("'lat' and 'lng' are required.")
    try:
        lat = float(lat); lng = float(lng)
    except (TypeError, ValueError):
        raise ValidationError("Coordinates must be numeric.")

    point = {"type": "Point", "coordinates": [lng, lat]}
    uid = ObjectId(str(g.current_user["id"]))

    profiles_col().update_one(
        {"user_id": uid},
        {"$set": {"gps_location": point, "updated_at": utcnow()},
         "$setOnInsert": {"user_id": uid, "created_at": utcnow()}},
        upsert=True,
    )
    users_col().update_one({"_id": uid}, {"$set": {"location": point, "updated_at": utcnow()}})

    _recompute(g.current_user["id"])
    return success({"location": point})



# ────────────────────────────── Listing ──────────────────────────────

@bp.get("")
@bp.get("/")
@require_authentication
def list_lawyers():
    """Public directory of verified lawyers (SRS §3.11)."""
    q = (request.args.get("q") or "").strip()
    specialty = (request.args.get("specialty") or "").strip()

    try:
        limit = min(max(int(request.args.get("limit", 100)), 1), 200)
    except (TypeError, ValueError):
        limit = 100
    try:
        offset = max(int(request.args.get("offset", 0)), 0)
    except (TypeError, ValueError):
        offset = 0

    profile_query: dict = {
        "is_verified": True,
        "is_publicly_visible": True,
    }
    if specialty:
        profile_query["specialties"] = specialty

    profiles = list(
        profiles_col()
        .find(profile_query)
        .sort("updated_at", -1)
        .skip(offset)
        .limit(limit)
    )
    log.info("list_lawyers: %d verified profiles", len(profiles))
    if not profiles:
        return success([])

    user_ids = [p["user_id"] for p in profiles if p.get("user_id")]

    # is_active is only enforced when it exists; missing field = active.
    users = {
        u["_id"]: u
        for u in users_col().find({
            "_id": {"$in": user_ids},
            "$or": [{"is_active": True}, {"is_active": {"$exists": False}}],
        })
    }
    log.info("list_lawyers: %d users resolved out of %d", len(users), len(user_ids))

    results = []
    for p in profiles:
        u = users.get(p.get("user_id"))
        if not u:
            log.warning("list_lawyers: no user for user_id=%s", p.get("user_id"))
            continue

        # NOTE: presence of a verified, visible lawyer_profiles doc is the
        # "is a lawyer" check. No role field required on users.

        full_name = (
            u.get("full_name")
            or " ".join(filter(None, [u.get("first_name"), u.get("last_name")])).strip()
            or u.get("email", "")
        )

        if q:
            hay = " ".join([
                full_name,
                p.get("bio") or "",
                " ".join(p.get("specialties") or []),
            ]).lower()
            if q.lower() not in hay:
                continue
        tier_data = get_public_tier_badge(str(u["_id"]))
        print(f"User {u['_id']} Tier Data: {tier_data}")  
        results.append({
            "id": str(u["_id"]),
            "user_id": str(u["_id"]),
            "full_name": full_name,
            "email": u.get("email"),
            "phone": u.get("phone"),
            "avatar_url": u.get("avatar_url"),
            "bio": p.get("bio") or "",
            "specialties": p.get("specialties") or [],
            "languages": p.get("languages") or [],
            "service_modes": p.get("service_modes") or [],
            "hourly_rate_minor": p.get("hourly_rate_minor") or 0,
            "currency": p.get("currency") or "ETB",
            "practice_address": p.get("practice_address") or {},
            "gps_location": p.get("gps_location"),
            "service_radius_km": p.get("service_radius_km") or 15,
            "is_verified": bool(p.get("is_verified")),
            "is_publicly_visible": bool(p.get("is_publicly_visible")),
            "loyalty_tier": tier_data,
        })

    log.info("list_lawyers: returning %d results", len(results))
    return success(results)

# ────────────────────────────── Customer ──────────────────────────────

@bp.post("/customer/profile")
@require_authentication
def upsert_customer_profile():
    body = _json()
    uid = ObjectId(str(g.current_user["id"]))
    allowed = ["bio", "practice_address", "gps_location", "preferred_language"]
    payload = {k: body[k] for k in allowed if k in body}
    payload["updated_at"] = utcnow()
    users_col().update_one({"_id": uid}, {"$set": payload})
    return success({"updated": True})


@bp.post("/customer/location")
@require_authentication
def set_customer_location():
    body = _json()
    lat, lng = body.get("lat"), body.get("lng")
    if lat is None or lng is None:
        raise ValidationError("'lat' and 'lng' are required.")
    point = {"type": "Point", "coordinates": [float(lng), float(lat)]}
    users_col().update_one(
        {"_id": ObjectId(str(g.current_user["id"]))},
        {"$set": {"location": point, "updated_at": utcnow()}},
    )
    return success({"location": point})





# # backend/api/v1/lawyer_routes.py
# """Lawyer profile routes — SRS §3.11, §3.17."""

# from bson import ObjectId
# from flask import Blueprint, g, request

# from core.collections import Collections
# from core.database import get_collection
# from core.exceptions import ValidationError
# from core.permissions import require_authentication, require_permission
# from core.response import success
# from models.base import utcnow

# bp = Blueprint("lawyers", __name__)


# def profiles_col():
#     return get_collection(Collections.LAWYER_PROFILES)


# def users_col():
#     return get_collection(Collections.USERS)


# def _json() -> dict:
#     body = request.get_json(silent=True)
#     if not isinstance(body, dict):
#         raise ValidationError("Request body must be a JSON object.")
#     return body


# def _recompute(user_id):
#     try:
#         from services.lawyer_verification_service import evaluate_lawyer_verification
#         evaluate_lawyer_verification(user_id)
#     except Exception:
#         pass


# # ────────────────────────────── Profile ──────────────────────────────

# @bp.post("/profile")
# @require_permission("lawyer.profile.update")
# def upsert_profile():
#     body = _json()
#     uid = ObjectId(str(g.current_user["id"]))

#     allowed = [
#         "license_number", "bio", "specialties", "languages",
#         "service_modes", "practice_address", "gps_location",
#         "service_radius_km", "hourly_rate_minor", "currency",
#     ]
#     payload = {k: body[k] for k in allowed if k in body}
#     if not payload:
#         raise ValidationError("No fields to update.")

#     if isinstance(payload.get("practice_address"), dict):
#         payload["practice_address"] = {
#             k: (v or "").strip() for k, v in payload["practice_address"].items()
#         }

#     now = utcnow()
#     profiles_col().update_one(
#         {"user_id": uid},
#         {
#             "$set": {**payload, "updated_at": now},
#             "$setOnInsert": {
#                 "user_id": uid,
#                 "created_at": now,
#                 "is_verified": False,
#                 "is_publicly_visible": False,
#             },
#         },
#         upsert=True,
#     )

#     # Mirror a few fields onto the user doc so login payload has them
#     mirror = {k: payload[k] for k in ("license_number",) if k in payload}
#     if mirror:
#         users_col().update_one({"_id": uid}, {"$set": {**mirror, "updated_at": now}})

#     _recompute(g.current_user["id"])

#     doc = profiles_col().find_one({"user_id": uid}) or {}
#     doc["_id"] = str(doc.get("_id", ""))
#     doc["user_id"] = str(doc.get("user_id", ""))
#     return success(doc, message="Profile saved.")


# @bp.get("/profile/me")
# @require_permission("lawyer.profile.read")
# def get_my_profile():
#     uid = ObjectId(str(g.current_user["id"]))
#     doc = profiles_col().find_one({"user_id": uid})
#     if not doc:
#         return success({
#             "user_id": str(uid),
#             "license_number": "",
#             "bio": "",
#             "specialties": [],
#             "languages": [],
#             "service_modes": [],
#             "practice_address": {},
#             "gps_location": None,
#             "service_radius_km": 15,
#             "hourly_rate_minor": 0,
#             "currency": "ETB",
#             "is_verified": False,
#             "is_publicly_visible": False,
#         })

#     doc["_id"] = str(doc["_id"])
#     doc["user_id"] = str(doc["user_id"])
#     return success(doc)


# @bp.get("/profile/me/status")
# @require_permission("lawyer.profile.read")
# def get_my_status():
#     """
#     Recompute on demand and return everything the UI needs:
#       kyc_status, credential_status, profile_completeness (%), per_field,
#       missing[], is_verified, is_publicly_visible
#     """
#     from services.lawyer_verification_service import evaluate_lawyer_verification
#     state = evaluate_lawyer_verification(g.current_user["id"]) or {}

#     state.setdefault("kyc_status", "none")
#     state.setdefault("credential_status", "none")
#     state.setdefault("profile_completeness", 0)
#     state.setdefault("profile_missing_fields", [])
#     state.setdefault("profile_per_field", {})
#     state.setdefault("verified_credential_count", 0)
#     state.setdefault("pending_credential_count", 0)
#     state.setdefault("is_verified", False)
#     state.setdefault("is_publicly_visible", False)

#     return success(state)


# # ────────────────────────────── Location ──────────────────────────────

# @bp.post("/profile/location")
# @require_permission("lawyer.profile.update")
# def set_location():
#     body = _json()
#     lat, lng = body.get("lat"), body.get("lng")
#     if lat is None or lng is None:
#         raise ValidationError("'lat' and 'lng' are required.")
#     try:
#         lat = float(lat); lng = float(lng)
#     except (TypeError, ValueError):
#         raise ValidationError("Coordinates must be numeric.")

#     point = {"type": "Point", "coordinates": [lng, lat]}
#     uid = ObjectId(str(g.current_user["id"]))

#     profiles_col().update_one(
#         {"user_id": uid},
#         {"$set": {"gps_location": point, "updated_at": utcnow()},
#          "$setOnInsert": {"user_id": uid, "created_at": utcnow()}},
#         upsert=True,
#     )
#     users_col().update_one({"_id": uid}, {"$set": {"location": point, "updated_at": utcnow()}})

#     _recompute(g.current_user["id"])
#     return success({"location": point})


# # ────────────────────────────── Customer ──────────────────────────────

# @bp.post("/customer/profile")
# @require_authentication
# def upsert_customer_profile():
#     body = _json()
#     uid = ObjectId(str(g.current_user["id"]))
#     allowed = ["bio", "practice_address", "gps_location", "preferred_language"]
#     payload = {k: body[k] for k in allowed if k in body}
#     payload["updated_at"] = utcnow()
#     users_col().update_one({"_id": uid}, {"$set": payload})
#     return success({"updated": True})


# @bp.post("/customer/location")
# @require_authentication
# def set_customer_location():
#     body = _json()
#     lat, lng = body.get("lat"), body.get("lng")
#     if lat is None or lng is None:
#         raise ValidationError("'lat' and 'lng' are required.")
#     point = {"type": "Point", "coordinates": [float(lng), float(lat)]}
#     users_col().update_one(
#         {"_id": ObjectId(str(g.current_user["id"]))},
#         {"$set": {"location": point, "updated_at": utcnow()}},
#     )
#     return success({"location": point})
