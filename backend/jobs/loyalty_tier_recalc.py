"""Celery task — recompute loyalty tiers for all users (FR-93)."""

from datetime import datetime, timezone
from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)

BATCH_LIMIT = 1000


@celery.task(
    name="jobs.loyalty_tier_recalc.recompute_all",
    bind=True,
    max_retries=2,
)
def recompute_all(self) -> dict:
    """Runs daily via beat. Recalculates Multi-Dimensional Scores and Tiers."""
    from models.loyalty_tier import find_tier_for_score

    profiles = get_collection(Collections.LOYALTY_PROFILES)
    users_col = get_collection(Collections.USERS)
    
    updated = 0
    scanned = 0

    for p in profiles.find({}).limit(BATCH_LIMIT):
        scanned += 1
        try:
            # 1. Fetch User Role (Needed to find the correct tier)
            user = users_col.find_one({"_id": p["user_id"]}, {"user_type": 1})
            role = user.get("user_type", "customer") if user else "customer"

            # 2. Calculate Weighted Score
            lifetime = float(p.get("lifetime_points", 0))
            quality = float(p.get("quality_score", 0.0))
            engagement = float(p.get("engagement_score", 0.0))
            
            total_score = (lifetime * 0.5) + (quality * 0.3) + (engagement * 0.2)

            # 3. Find Correct Tier for that Role and Score
            correct_tier = find_tier_for_score(role, total_score)
            correct_id = correct_tier["_id"] if correct_tier else None
            current_id = p.get("tier_id")

            # 4. Update if changed or if total_score needs saving
            if str(correct_id) != str(current_id) or p.get("total_tier_score") != total_score:
                profiles.update_one(
                    {"_id": p["_id"]},
                    {"$set": {
                        "tier_id": correct_id,
                        "total_tier_score": total_score,
                        "tier_updated_at": datetime.now(timezone.utc),
                    }},
                )
                updated += 1
                log.info(
                    "Tier updated for user %s (%s): Score %.1f -> %s",
                    p["user_id"], role, total_score, correct_tier["name"] if correct_tier else "None",
                )
        except Exception as e:
            log.exception("Tier recalc failed for profile %s: %s", p.get("_id"), e)

    result = {"scanned": scanned, "updated": updated}
    log.info("Loyalty tier recalc (batch): %s", result)
    return result

@celery.task(name="jobs.loyalty_tier_recalc.recompute_single_user")
def recompute_single_user(user_id: str) -> dict:
    """Recompute tier for one user, checking Upwork-style strict rules."""
    from models.loyalty_profile import find_profile
    from models.loyalty_tier import find_tier_for_score, tiers_col

    p = find_profile(user_id)
    if not p:
        return {"error": "not_found"}

    # 1. Fetch Role
    user = get_collection(Collections.USERS).find_one({"_id": ObjectId(str(user_id))}, {"user_type": 1})
    role = user.get("user_type", "customer") if user else "customer"

    # 2. Calculate Score
    lifetime = float(p.get("lifetime_points", 0))
    quality = float(p.get("quality_score", 0.0))
    engagement = float(p.get("engagement_score", 0.0))
    completed_jobs = int(p.get("completed_jobs", 0))
    success_rate = float(p.get("success_rate", 100.0))
    
    total_score = (lifetime * 0.5) + (quality * 0.3) + (engagement * 0.2)

    # 3. Find ALL tiers for this role, sorted from highest to lowest
    all_tiers = list(tiers_col().find({"target_role": role, "is_active": True}).sort("min_score", -1))
    
    correct_tier = None
    for tier in all_tiers:
        # Check Score
        if total_score >= tier.get("min_score", 0) and total_score <= tier.get("max_score", 999999):
            # Ensure they meet the job count and success rate
            if completed_jobs >= tier.get("min_jobs", 0) and success_rate >= tier.get("min_success_rate", 0.0):
                correct_tier = tier
                break # Found the highest eligible tier

    # 4. Update DB
    tier_id = correct_tier["_id"] if correct_tier else None
    get_collection(Collections.LOYALTY_PROFILES).update_one(
        {"_id": p["_id"]},
        {"$set": {
            "tier_id": tier_id,
            "total_tier_score": total_score,
            "tier_updated_at": datetime.now(timezone.utc),
        }},
    )
    
    return {
        "user_id": str(user_id), 
        "tier": correct_tier["name"] if correct_tier else "None",
        "score": total_score
    }