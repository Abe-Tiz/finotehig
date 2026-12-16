"""Loyalty profile — SRS FR-90, FR-97."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

# def profiles_col():
#     return get_collection(Collections.LOYALTY_PROFILES)

# def ensure_profile(*, user_id) -> dict:
#     existing = profiles_col().find_one({"user_id": ObjectId(str(user_id))})
#     if existing:
#         return existing
#     doc = {
#         "_id": new_object_id(),
#         "user_id": ObjectId(str(user_id)),
#         "points_balance": 0,
#         "lifetime_points": 0,
#         "total_tier_score": 0.0,
#         "quality_score": 0.0,
#         "engagement_score": 0.0,
#         "tier_id": None,
#         "tier_updated_at": None,
#         "created_at": utcnow(),
#         "updated_at": utcnow(),
#     }
#     profiles_col().insert_one(doc)
#     return doc

def profiles_col():
    return get_collection(Collections.LOYALTY_PROFILES)

def ensure_profile(*, user_id) -> dict:
    existing = profiles_col().find_one({"user_id": ObjectId(str(user_id))})
    if existing:
        return existing
    
    doc = {
        "_id": new_object_id(),
        "user_id": ObjectId(str(user_id)),
        "points_balance": 0,
        "lifetime_points": 0,
        "total_tier_score": 0.0,
        "quality_score": 0.0,
        "engagement_score": 0.0,
        # ✅ NEW: Strict Upwork-style metrics
        "completed_jobs": 0,
        "disputes": 0,
        "success_rate": 100.0, 
        
        "tier_id": None,
        "tier_updated_at": None,
        "created_at": utcnow(),
        "updated_at": utcnow(),
    }
    profiles_col().insert_one(doc)
    return doc


def find_profile(user_id) -> dict | None:
    return profiles_col().find_one({"user_id": ObjectId(str(user_id))})


def update_balance(
    *, user_id, new_balance: int, new_lifetime: int,
    quality_score: float = 0.0, engagement_score: float = 0.0,
    completed_jobs: int = 0, disputes: int = 0 # ✅ NEW
) -> dict | None:
    
    # Calculate success rate dynamically
    total_outcomes = completed_jobs + disputes
    success_rate = 100.0 if total_outcomes == 0 else round((completed_jobs / total_outcomes) * 100, 1)

    update: dict = {
        "points_balance": new_balance,
        "lifetime_points": new_lifetime,
        "quality_score": quality_score,
        "engagement_score": engagement_score,
        "completed_jobs": completed_jobs,
        "disputes": disputes,
        "success_rate": success_rate,
        "updated_at": utcnow(),
    }
    profiles_col().update_one({"user_id": ObjectId(str(user_id))}, {"$set": update})
    return find_profile(user_id)


# def update_balance(
#     *, user_id, new_balance: int, new_lifetime: int,
#     quality_score: float = 0.0, engagement_score: float = 0.0
# ) -> dict | None:
#     update: dict = {
#         "points_balance": new_balance,
#         "lifetime_points": new_lifetime,
#         "quality_score": quality_score,
#         "engagement_score": engagement_score,
#         "updated_at": utcnow(),
#     }
#     profiles_col().update_one({"user_id": ObjectId(str(user_id))}, {"$set": update})
#     return find_profile(user_id)














# """Loyalty profile — SRS FR-90, FR-97."""

# from bson import ObjectId

# from core.collections import Collections
# from core.database import get_collection
# from models.base import new_object_id, utcnow


# def profiles_col():
#     return get_collection(Collections.LOYALTY_PROFILES)


# def ensure_profile(*, user_id) -> dict:
#     existing = profiles_col().find_one({"user_id": ObjectId(str(user_id))})
#     if existing:
#         return existing
#     doc = {
#         "_id": new_object_id(),
#         "user_id": ObjectId(str(user_id)),
#         "points_balance": 0,
#         "lifetime_points": 0,
#         "tier_id": None,
#         "tier_updated_at": None,
#         "created_at": utcnow(),
#         "updated_at": utcnow(),
#     }
#     profiles_col().insert_one(doc)
#     return doc


# def find_profile(user_id) -> dict | None:
#     return profiles_col().find_one({"user_id": ObjectId(str(user_id))})


# def update_balance(
#     *, user_id, new_balance: int, new_lifetime: int, tier_id=None,
# ) -> dict | None:
#     update: dict = {
#         "points_balance": new_balance,
#         "lifetime_points": new_lifetime,
#         "updated_at": utcnow(),
#     }
#     if tier_id is not None:
#         update["tier_id"] = tier_id
#         update["tier_updated_at"] = utcnow()
#     profiles_col().update_one({"user_id": ObjectId(str(user_id))}, {"$set": update})
#     return find_profile(user_id)