"""
Loyalty service — SRS §3.10 (FR-90 → FR-101).
Multi-Dimensional Scoring Engine: Transactional Points + Quality/Engagement Scores.
"""

from bson import ObjectId
from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from core.feature_flags import SCOPE_GLOBAL, is_payments_enabled
from core.logger import get_logger
from models.loyalty_profile import ensure_profile, find_profile, update_balance
from models.loyalty_tier import (
    find_tier_by_id,
    find_tier_for_score,
    list_tiers as _list_tiers,
    upsert_tier as _upsert_tier_model,
)
from models.loyalty_transaction import append_loyalty_txn, list_for_user

log = get_logger(__name__)

# ==================================================================
# DEFAULT SCORING RULES (FR-91, FR-92)
# ==================================================================

DEFAULT_LAWYER_RULES = {
    # Core Earnings
    "lawyer.case_completed": 60,            
    "lawyer.consultation_completed": 40,
    "lawyer.service_completed": 60,
    
    # Quality Bonuses (Upwork Top Rated style)
    "lawyer.rating_5_star": 50,             
    "lawyer.rating_4_star": 20,
    "lawyer.rating_3_star": 0,               
    
    # Penalties (Only applied if rating is strictly below 3 stars)
    "lawyer.rating_below_3_star": -50,       
    "lawyer.dispute_lost": -250,             
    "lawyer.cancellation_short_notice": -30,
    "lawyer.appointment_no_show": -30,      
}

DEFAULT_CUSTOMER_RULES = {
    "customer.case_closed": 20,
    "customer.appointment_attended": 10,
    
    # Customer rewards for engaging with the platform
    "customer.consultation_rated": 15,       
    "customer.referral_signup": 100,
    "customer.payment_on_time": 20,
    
    # Customer Penalties
    "customer.payment_late": -15,
    "customer.appointment_no_show": -15,    
}


def _rules(role: str) -> dict:
    from models.setting import get_setting
    key = f"loyalty_{role}_rules"
    default = DEFAULT_LAWYER_RULES if role == "lawyer" else DEFAULT_CUSTOMER_RULES
    return get_setting(key, default) or default


# ==================================================================
# READ
# ==================================================================
def get_my_profile(user_id: str) -> dict:
    p = ensure_profile(user_id=user_id)
    tier = None
    if p.get("tier_id"):
        tier = find_tier_by_id(p["tier_id"])
        if tier and "_id" in tier:
            tier["_id"] = str(tier["_id"])
    return {
        "points_balance": p["points_balance"],
        "lifetime_points": p["lifetime_points"],
        "total_tier_score": p.get("total_tier_score", 0.0),
        "quality_score": p.get("quality_score", 0.0),
        "engagement_score": p.get("engagement_score", 0.0),
        "tier": tier,
        "tier_updated_at": p.get("tier_updated_at"),
    }

def get_history(user_id: str, limit: int = 200) -> list[dict]:
    items = list_for_user(user_id, limit=limit)
    for it in items:
        it["_id"] = str(it["_id"])
        it["user_id"] = str(it["user_id"])
        if it.get("reference_id"):
            it["reference_id"] = str(it["reference_id"])
    return items

def get_tiers(target_role: str = None, active_only: bool = True) -> list[dict]:
    # Updated model handles role filtering
    items = _list_tiers(target_role=target_role, active_only=active_only)
    for it in items:
        it["_id"] = str(it["_id"])
    return items

def get_tier(tier_id: str) -> dict:
    t = find_tier_by_id(tier_id)
    if not t:
        raise NotFoundError("Tier not found.")
    t["_id"] = str(t["_id"])
    return t

def get_dashboard(user_id: str, role: str) -> dict:
    """FR-97 — loyalty dashboard."""
    return {
        "profile": get_my_profile(user_id),
        "recent_transactions": get_history(user_id, limit=20),
        "available_tiers": get_tiers(target_role=role, active_only=True),
    }



def upsert_tier(
    *,
    name: str,
    target_role: str,
    min_score: float,
    max_score: float,
    search_boost: float = 0.0,
    benefits: dict | None = None,
    min_jobs: int = 0,
    min_success_rate: float = 0.0,
    actor_id: str | None = None,
) -> dict:
    """Create or update a tier by name and role."""
    if not name or not name.strip():
        raise ValidationError("name is required.")
    
    if target_role not in ("lawyer", "customer"):
        raise ValidationError("target_role must be 'lawyer' or 'customer'.")
        
    name = name.strip()

    if min_score < 0:
        raise ValidationError("min_score must be >= 0.")
    if max_score < min_score:
        raise ValidationError("max_score must be >= min_score.")

    # Overlap check against other tiers for the same role
    for other in _list_tiers(target_role=target_role, active_only=True):
        if other.get("name") == name:
            continue
        o_min = float(other.get("min_score", 0))
        o_max = float(other.get("max_score", 0))
        if not (max_score < o_min or min_score > o_max):
            raise ConflictError(
                f"Tier range [{min_score}, {max_score}] overlaps "
                f"existing {target_role} tier '{other.get('name')}' [{o_min}, {o_max}]."
            )

    tier = _upsert_tier_model(
        name=name,
        target_role=target_role,
        min_score=min_score,
        max_score=max_score,
        search_boost=float(search_boost or 0.0),
        benefits=benefits or {},
        min_jobs=min_jobs,
        min_success_rate=min_success_rate,
    )

    write_audit(
        module="loyalty",
        action="tier_upserted",
        entity_type="loyalty_tier",
        entity_id=tier["_id"],
        after_state={
            "name": name, 
            "target_role": target_role, 
            "min_score": min_score, 
            "max_score": max_score,
            "min_jobs": min_jobs,
            "min_success_rate": min_success_rate
        },
        actor_id=ObjectId(actor_id) if actor_id else None,
    )

    log.info("Loyalty tier upserted: %s for %s range=[%.1f, %.1f]", name, target_role, min_score, max_score)
    tier["_id"] = str(tier["_id"])
    return tier




def deactivate_tier(*, tier_id: str, actor_id: str) -> dict:
    existing = find_tier_by_id(tier_id)
    if not existing:
        raise NotFoundError("Tier not found.")

    from core.collections import Collections
    from core.database import get_collection
    profiles_using = get_collection(Collections.LOYALTY_PROFILES).count_documents(
        {"tier_id": existing["_id"]}
    )
    if profiles_using > 0:
        raise ConflictError(f"Cannot deactivate tier — {profiles_using} profiles are on it.")

    from models.base import utcnow
    get_collection(Collections.LOYALTY_TIERS).update_one(
        {"_id": existing["_id"]},
        {"$set": {"is_active": False, "updated_at": utcnow()}},
    )

    write_audit(
        module="loyalty",
        action="tier_deactivated",
        entity_type="loyalty_tier",
        entity_id=existing["_id"],
        after_state={"is_active": False},
        actor_id=ObjectId(actor_id),
    )

    updated = find_tier_by_id(tier_id)
    updated["_id"] = str(updated["_id"])
    return updated




def earn(
    *,
    user_id,
    role: str,
    action: str,
    reference_type: str | None = None,
    reference_id=None,
    points_override: int | None = None,
) -> dict:
    """
    Award points and update strict Upwork-style counters.
    """
    from jobs.loyalty_tier_recalc import recompute_single_user
    rules = _rules(role)
    points = points_override if points_override is not None else rules.get(action, 0)
    
    if points == 0:
        return {"skipped": True, "reason": "no_rule"}

    profile = ensure_profile(user_id=user_id)
    
    # 1. Update Balances
    new_balance = max(0, int(profile["points_balance"]) + points)
    new_lifetime = max(0, int(profile["lifetime_points"]) + max(0, points))
    
    # 2. Update Raw Dimensional Scores
    quality_score = float(profile.get("quality_score", 0.0))
    engagement_score = float(profile.get("engagement_score", 0.0))
    completed_jobs = int(profile.get("completed_jobs", 0))
    disputes = int(profile.get("disputes", 0))
    
    if role == "lawyer":
        if "rating" in action or "dispute" in action or "cancellation" in action:
            quality_score = max(0, quality_score + points)
            
        #  STRICT COUNT TRACKING
        if "case_completed" in action or "service_completed" in action:
            completed_jobs += 1
        elif "dispute_lost" in action:
            disputes += 1
            
    elif role == "customer":
        if "course" in action or "referral" in action or "review" in action or "rated" in action:
            engagement_score = max(0, engagement_score + points)

    # 3. Save Transaction (Audit Trail)
    append_loyalty_txn(
        user_id=user_id,
        type="earn" if points > 0 else "penalty",
        points=points,
        balance_after=new_balance,
        reason=action,
        reference_type=reference_type,
        reference_id=reference_id,
    )

    # 4. Save Profile Updates
    update_balance(
        user_id=user_id,
        new_balance=new_balance,
        new_lifetime=new_lifetime,
        quality_score=quality_score,
        engagement_score=engagement_score,
        completed_jobs=completed_jobs,
        disputes=disputes
    )

    # 5. Trigger Background Tier Recalc
    from jobs.dispatch import dispatch
    dispatch(recompute_single_user, str(user_id))

    write_audit(
        module="loyalty",
        action="score_updated",
        entity_type="user",
        entity_id=ObjectId(str(user_id)),
        after_state={
            "points_earned": points, 
            "action": action,
            "completed_jobs": completed_jobs,
            "disputes": disputes
        },
        actor_id=ObjectId(str(user_id)),
    )
    
    return {
        "earned": points, 
        "balance": new_balance, 
        "message": "Tier recalculation scheduled in background."
    }



# ==================================================================
# REDEEM & ADMIN
# ==================================================================
def redeem_for_wallet(*, user_id, points: int, actor_id: str) -> dict:
    if points <= 0:
        raise ValidationError("points must be > 0.")

    profile = ensure_profile(user_id=user_id)
    if int(profile["points_balance"]) < points:
        raise BusinessRuleError("Insufficient loyalty points.")

    from models.setting import get_setting
    rate = float(get_setting("loyalty_wallet_conversion_rate", 1.0))
    credit_minor = int(points * rate)

    new_balance = int(profile["points_balance"]) - points
    append_loyalty_txn(
        user_id=user_id,
        type="redeem",
        points=-points,
        balance_after=new_balance,
        reason="wallet_conversion",
    )
    
    # Note: We do NOT decrease lifetime_points or quality_score on redemption
    update_balance(
        user_id=user_id,
        new_balance=new_balance,
        new_lifetime=profile["lifetime_points"],
        quality_score=profile.get("quality_score", 0.0),
        engagement_score=profile.get("engagement_score", 0.0),
        total_tier_score=profile.get("total_tier_score", 0.0)
    )

    from services.wallet_service import admin_adjust_wallet
    admin_adjust_wallet(
        user_id=user_id,
        amount_minor=credit_minor,
        reason=f"Loyalty points redemption ({points} LP)",
        actor_id=actor_id,
    )

    write_audit(
        module="loyalty",
        action="redeemed",
        entity_type="user",
        entity_id=ObjectId(str(user_id)),
        after_state={"points": points, "credit_minor": credit_minor},
        actor_id=ObjectId(actor_id),
    )
    return {
        "redeemed_points": points,
        "credited_minor": credit_minor,
        "balance": new_balance,
    }

def admin_adjust(*, user_id: str, points: int, reason: str, actor_id: str) -> dict:
    if not reason or len(reason.strip()) < 3:
        raise ValidationError("Reason (≥3 chars) required.")

    profile = ensure_profile(user_id=user_id)
    new_balance = int(profile["points_balance"]) + points
    if new_balance < 0:
        raise ValidationError("Adjustment would make balance negative.")

    append_loyalty_txn(
        user_id=user_id,
        type="adjust",
        points=points,
        balance_after=new_balance,
        reason="manual",
    )
    update_balance(
        user_id=user_id,
        new_balance=new_balance,
        new_lifetime=profile["lifetime_points"],
        quality_score=profile.get("quality_score", 0.0),
        engagement_score=profile.get("engagement_score", 0.0),
        total_tier_score=profile.get("total_tier_score", 0.0)
    )
    write_audit(
        module="loyalty",
        action="admin_adjust",
        entity_type="user",
        entity_id=ObjectId(str(user_id)),
        before_state={"balance": profile["points_balance"]},
        after_state={"balance": new_balance, "reason": reason},
        actor_id=ObjectId(actor_id),
    )
    return {"balance": new_balance}


def get_public_tier_badge(user_id: str) -> dict | None:
    """Fetch the tier name and badge for public display."""
    profile = find_profile(user_id)
    if not profile or not profile.get("tier_id"):
        return None
        
    tier = find_tier_by_id(profile["tier_id"])
    if not tier:
        return None
        
    return {
        "name": tier["name"],
        "search_boost": tier.get("search_boost", 0.0),
        "benefits": tier.get("benefits", {})
    }

