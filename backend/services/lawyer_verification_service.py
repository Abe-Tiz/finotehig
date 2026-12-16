# backend/services/lawyer_verification_service.py
"""
Compute a lawyer's verification + public-visibility status.

Called after any event that could change the state:
  - KYC submitted / approved / rejected
  - Credential uploaded / verified / rejected
  - Profile updated
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from models.base import utcnow

log = get_logger(__name__)


REQUIRED_PROFILE_FIELDS = [
    ("full_name",          "Full name",             1),
    ("bio",                "Bio",                   2),
    ("specialties",        "Specialties",           2),
    ("languages",          "Languages",             1),
    ("service_modes",      "Service modes",         1),
    ("practice_address",   "Practice address",      2),
    ("gps_location",       "Map location",          1),
    ("hourly_rate_minor",  "Hourly rate",           1),
    ("license_number",     "License number",        2),
]

TOTAL_WEIGHT = sum(w for _, _, w in REQUIRED_PROFILE_FIELDS)


# ───────────────────────── Collection accessors ─────────────────────────
# Names match core/collections.py exactly.

def users_col():
    return get_collection(Collections.USERS)


def kyc_col():
    return get_collection(Collections.KYC_VERIFICATIONS)     # ← fixed


def profiles_col():
    return get_collection(Collections.LAWYER_PROFILES)


def credentials_col():
    return get_collection(Collections.LAWYER_CREDENTIALS)    # ← fixed


# ───────────────────────────── Evaluator ─────────────────────────────

def _field_filled(field: str, v) -> bool:
    if v is None:
        return False
    if field == "hourly_rate_minor":
        return isinstance(v, int) and v > 0
    if field == "practice_address":
        return isinstance(v, dict) and bool(v.get("city"))
    if field == "gps_location":
        return isinstance(v, dict) and "coordinates" in v
    if isinstance(v, (list, tuple, str, dict)):
        return len(v) > 0
    return True


def _evaluate_profile(profile: dict) -> dict:
    if not profile:
        profile = {}

    per_field = {}
    earned = 0
    missing = []

    for field, label, weight in REQUIRED_PROFILE_FIELDS:
        filled = _field_filled(field, profile.get(field))
        per_field[field] = {"label": label, "filled": filled, "weight": weight}
        if filled:
            earned += weight
        else:
            missing.append({"field": field, "label": label})

    percent = int(round((earned / TOTAL_WEIGHT) * 100))
    return {
        "percent": percent,
        "complete": percent == 100,
        "missing": missing,
        "per_field": per_field,
    }


def evaluate_lawyer_verification(user_id) -> dict:
    """Recompute and persist verification state for a lawyer."""
    try:
        uid = ObjectId(str(user_id))
    except Exception:
        log.warning("evaluate_lawyer_verification: bad user id %r", user_id)
        return {}

    user = users_col().find_one({"_id": uid})
    if not user:
        log.warning("evaluate_lawyer_verification: user not found %s", user_id)
        return {}

    # ── KYC ──
    kyc = kyc_col().find_one({"user_id": uid}, sort=[("created_at", -1)])
    kyc_status = (kyc or {}).get("status", "none")

    # ── Profile completeness ──
    profile = profiles_col().find_one({"user_id": uid}) or {}
    merged = {**user, **profile}
    profile_eval = _evaluate_profile(merged)

    # ── Credentials ──
    creds = list(credentials_col().find({"lawyer_id": uid}))
    cred_counts = {"verified": 0, "pending": 0, "rejected": 0}
    for c in creds:
        s = c.get("verification_status") or "pending"
        if s in cred_counts:
            cred_counts[s] += 1

    if cred_counts["verified"] > 0:
        credential_status = "verified"
    elif cred_counts["pending"] > 0:
        credential_status = "pending"
    elif cred_counts["rejected"] > 0:
        credential_status = "rejected"
    else:
        credential_status = "none"

    # ── Composite ──
    is_verified = (
        kyc_status == "approved"
        and cred_counts["verified"] >= 1
        and profile_eval["complete"]
    )

    update = {
        "kyc_status":                kyc_status,
        "profile_completeness":      profile_eval["percent"],
        "profile_missing_fields":    profile_eval["missing"],
        "profile_per_field":         profile_eval["per_field"],
        "credential_status":         credential_status,
        "verified_credential_count": cred_counts["verified"],
        "pending_credential_count":  cred_counts["pending"],
        "is_verified":               is_verified,
        "is_publicly_visible":       is_verified,
        "verification_updated_at":   utcnow(),
    }

    users_col().update_one({"_id": uid}, {"$set": update})

    try:
        profiles_col().update_one(
            {"user_id": uid},
            {"$set": {
                "is_verified":          is_verified,
                "is_publicly_visible":  is_verified,
                "profile_completeness": profile_eval["percent"],
                "credential_status":    credential_status,
                "kyc_status":           kyc_status,
                "updated_at":           utcnow(),
            }},
        )
    except Exception:
        pass

    log.info(
        "verification %s → kyc=%s cred=%s profile=%s%% verified=%s",
        user_id, kyc_status, credential_status, profile_eval["percent"], is_verified,
    )
    return update

