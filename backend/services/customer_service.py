from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.customer_profile import create_or_update_profile, find_profile_by_user
from core.logger import get_logger

log = get_logger(__name__)


def get_my_customer_profile(user_id: str) -> dict:
    user_oid = ObjectId(str(user_id))

    # 1. Fetch base user data
    user = get_collection(Collections.USERS).find_one({"_id": user_oid})
    if not user:
        return {}

    # 2. Fetch specific customer profile
    profile = find_profile_by_user(user_id) or {}
    loc = profile.get("location") if isinstance(profile.get("location"), dict) else {}
    location = {
        "city": loc.get("city", ""),
        "region": loc.get("region", ""),
        "subcity": loc.get("subcity", ""),
    }

    # 3. Real interaction counts
    cases_count = get_collection(Collections.CASES).count_documents({"customer_id": user_oid})
    appts_count = get_collection(Collections.APPOINTMENTS).count_documents({"customer_id": user_oid})
    consults_count = get_collection(Collections.CONSULTATIONS).count_documents({"customer_id": user_oid})

    # 4. Merge data
    result = {
        "user_id": str(user_id),
        "full_name": user.get("full_name") or f"{user.get('first_name', '')} {user.get('last_name', '')}".strip(),
        "email": user.get("email") or "",
        "phone": user.get("phone") or "",
        "avatar_url": user.get("avatar_url"),
        "bio": profile.get("bio", ""),
        "location": location,
        "client_type": profile.get("client_type", "individual"),
        "company_name": profile.get("company_name", ""),
        "preferred_contact_method": profile.get("preferred_contact_method", "in_app"),
        "preferred_language": profile.get("preferred_language") or user.get("preferred_language", "en"),
        "kyc_status": user.get("kyc_status", "none"),
        "stats": {
            "cases_count": cases_count,
            "appointments_count": appts_count,
            "consultations_count": consults_count,
            "total_interactions": cases_count + appts_count + consults_count,
        },
    }

    # 5. Calculate Completeness
    fields = [
        bool(result["full_name"].strip()),
        bool(result["phone"].strip()),
        bool(result["bio"].strip()),
        bool(location["city"].strip()),
        bool(location["region"].strip()),
    ]
    result["profile_completeness"] = int((sum(fields) / len(fields)) * 100)

    return result


def update_my_customer_profile(user_id: str, data: dict) -> dict:
    user_oid = ObjectId(str(user_id))

    # Update User Base Data
    user_updates = {}
    if "full_name" in data and isinstance(data["full_name"], str):
        user_updates["full_name"] = data["full_name"].strip()
    if "phone" in data and isinstance(data["phone"], str):
        user_updates["phone"] = data["phone"].strip()
    if "preferred_language" in data and isinstance(data["preferred_language"], str):
        user_updates["preferred_language"] = data["preferred_language"].strip()

    if user_updates:
        get_collection(Collections.USERS).update_one(
            {"_id": user_oid},
            {"$set": user_updates},
        )

    # Update Customer Profile Data
    profile_data = {}
    if "bio" in data and isinstance(data["bio"], str):
        profile_data["bio"] = data["bio"].strip()
    if "location" in data and isinstance(data["location"], dict):
        loc = data["location"]
        profile_data["location"] = {
            "city": str(loc.get("city", "")).strip(),
            "region": str(loc.get("region", "")).strip(),
            "subcity": str(loc.get("subcity", "")).strip(),
        }
    if "client_type" in data and data["client_type"] in ("individual", "business"):
        profile_data["client_type"] = data["client_type"]
    if "company_name" in data and isinstance(data["company_name"], str):
        profile_data["company_name"] = data["company_name"].strip()
    if "preferred_contact_method" in data and data["preferred_contact_method"] in ("in_app", "phone", "email", "video"):
        profile_data["preferred_contact_method"] = data["preferred_contact_method"]
    if "preferred_language" in data and isinstance(data["preferred_language"], str):
        profile_data["preferred_language"] = data["preferred_language"].strip()

    if profile_data:
        create_or_update_profile(user_id=user_id, data=profile_data)

    return get_my_customer_profile(user_id)
