"""Loyalty tiers — SRS FR-93."""

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

def tiers_col():
    return get_collection(Collections.LOYALTY_TIERS)

def upsert_tier(
    *,
    name: str,
    target_role: str,
    min_score: float,
    max_score: float,
    search_boost: float = 0.0,
    benefits: dict | None = None,
    # ✅ NEW: Strict Upwork Requirements
    min_jobs: int = 0,
    min_success_rate: float = 0.0,
) -> dict:
    tiers_col().update_one(
        {"name": name, "target_role": target_role},
        {
            "$set": {
                "name": name,
                "target_role": target_role,
                "min_score": min_score,
                "max_score": max_score,
                "search_boost": search_boost,
                "benefits": benefits or {},
                "min_jobs": min_jobs,
                "min_success_rate": min_success_rate,
                "is_active": True,
            },
            "$setOnInsert": {"_id": new_object_id(), "created_at": utcnow()},
        },
        upsert=True,
    )
    return tiers_col().find_one({"name": name, "target_role": target_role})



def list_tiers(target_role: str = None, active_only: bool = True) -> list[dict]:
    q = {}
    if active_only:
        q["is_active"] = True
    if target_role:
        q["target_role"] = target_role
    return list(tiers_col().find(q).sort("min_score", 1))

def find_tier_by_id(tier_id) -> dict | None:
    from bson import ObjectId
    return tiers_col().find_one({"_id": ObjectId(str(tier_id))})

def find_tier_for_score(role: str, score: float) -> dict | None:
    return tiers_col().find_one({
        "target_role": role,
        "min_score": {"$lte": score},
        "max_score": {"$gte": score},
        "is_active": True,
    })












# """Loyalty tiers — SRS FR-93."""

# from core.collections import Collections
# from core.database import get_collection
# from models.base import new_object_id, utcnow


# def tiers_col():
#     return get_collection(Collections.LOYALTY_TIERS)


# def upsert_tier(
#     *,
#     name: str,
#     min_points: int,
#     max_points: int,
#     search_boost: float = 0.0,
#     benefits: dict | None = None,
# ) -> dict:
#     tiers_col().update_one(
#         {"name": name},
#         {
#             "$set": {
#                 "name": name,
#                 "min_points": min_points,
#                 "max_points": max_points,
#                 "search_boost": search_boost,
#                 "benefits": benefits or {},
#                 "is_active": True,
#             },
#             "$setOnInsert": {"_id": new_object_id(), "created_at": utcnow()},
#         },
#         upsert=True,
#     )
#     return tiers_col().find_one({"name": name})


# def list_tiers(active_only: bool = True) -> list[dict]:
#     q = {"is_active": True} if active_only else {}
#     return list(tiers_col().find(q).sort("min_points", 1))


# def find_tier_by_id(tier_id) -> dict | None:
#     from bson import ObjectId
#     return tiers_col().find_one({"_id": ObjectId(str(tier_id))})


# def find_tier_for_points(points: int) -> dict | None:
#     return tiers_col().find_one({
#         "min_points": {"$lte": points},
#         "max_points": {"$gte": points},
#         "is_active": True,
#     })