"""
Rating service — SRS §3.12.
Enforces verified-interaction-only (FR-121), edit window (FR-122),
right of reply (FR-123), moderation (FR-124), reporting (FR-125).
"""

from datetime import datetime, timezone

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError, ConflictError, NotFoundError,
    PermissionDeniedError, ValidationError,
)
from core.logger import get_logger
from models.rating import (
    aggregate_for_ratee, create_rating, find_by_interaction,
    find_rating, list_for_ratee, moderate_rating, update_rating,
)
from models.rating_moderation import log_moderation
from models.rating_report import create_report, list_reports
from models.rating_response import create_response, find_response
from models.user import users_col

log = get_logger(__name__)


def _verify_interaction(interaction_type: str, interaction_id: str, rater_id: str) -> dict:
    # ★ Helper to safely fetch the true User ID of the lawyer
    def get_true_lawyer_id(raw_lawyer_id):
        from models.lawyer_profile import lawyers_col
        profile = lawyers_col().find_one({"_id": ObjectId(raw_lawyer_id)})
        if profile:
            return profile["user_id"]
        return raw_lawyer_id # Fallback if it's already a user_id

    if interaction_type == "consultation":
        from models.consultation import find_consultation
        c = find_consultation(interaction_id)
        if not c or c["status"] != "completed":
            raise BusinessRuleError("Consultation not completed.")
        if str(c["customer_id"]) != str(rater_id):
            raise PermissionDeniedError("Only the customer can rate this consultation.")
        
        return {"ratee_id": get_true_lawyer_id(c["lawyer_id"])} # ★ FIXED

    if interaction_type == "appointment":
        from models.appointment import find_appointment
        a = find_appointment(interaction_id)
        if not a or a["status"] != "completed":
            raise BusinessRuleError("Appointment not completed.")
        if str(a["customer_id"]) != str(rater_id):
            raise PermissionDeniedError("Only the customer can rate this appointment.")
            
        return {"ratee_id": get_true_lawyer_id(a["lawyer_id"])} # ★ FIXED
        
    if interaction_type == "case":
        from models.case import find_case
        c = find_case(interaction_id)
        if not c or c["status"] not in ("closed", "archived"):
            raise BusinessRuleError("Case is not closed.")
        if str(c["customer_id"]) != str(rater_id):
            raise PermissionDeniedError("Only the customer can rate this case.")
        return {"ratee_id": get_true_lawyer_id(c["lawyer_id"])} # ★ FIXED
    if interaction_type == "service":
        from models.service_request import find_request
        s = find_request(interaction_id)
        if not s:
            raise NotFoundError("Service request not found.")
        if s["status"] not in ("delivered", "completed"):
            raise BusinessRuleError("Service must be delivered before rating.")
        if str(s["customer_id"]) != str(rater_id):
            raise PermissionDeniedError("Only the customer can rate this service.")
        return {"ratee_id": s["lawyer_id"]}
    
    raise ValidationError(f"Unknown interaction_type: {interaction_type}")


def submit_rating(
    *,
    rater_id: str,
    interaction_type: str,
    interaction_id: str,
    overall_score: int,
    sub_scores: dict | None = None,
    review_text: str | None = None,
) -> dict:
    interaction = _verify_interaction(interaction_type, interaction_id, rater_id)
    ratee_id = interaction["ratee_id"]

    existing = find_by_interaction(
        rater_id=rater_id, interaction_type=interaction_type,
        interaction_id=interaction_id,
    )
    if existing:
        raise ConflictError("You have already rated this interaction.")

    r = create_rating(
        rater_id=rater_id, ratee_id=ratee_id,
        interaction_type=interaction_type,
        interaction_id=interaction_id,
        overall_score=overall_score,
        sub_scores=sub_scores, review_text=review_text,
    )

    if interaction_type == "service":
        from models.service_request import update_status
        update_status(interaction_id, "completed")

    _refresh_lawyer_cache(ratee_id)

    # Award loyalty points (FR-127)
    try:
        from services.loyalty_service import earn
        earn(user_id=rater_id, role="customer", action="customer.review",
             reference_type="rating", reference_id=r["_id"])
    except Exception as e:
        log.warning("Loyalty earn failed on rating: %s", e)

    write_audit(
        module="rating", action="submitted",
        entity_type="rating", entity_id=r["_id"],
        after_state={"score": overall_score, "type": interaction_type},
        actor_id=ObjectId(rater_id),
    )
    return r


def _refresh_lawyer_cache(ratee_id) -> None:
    """Recompute lawyer aggregate and update `rating_avg`/`rating_count` (FR-119, FR-128)."""
    from models.lawyer_profile import lawyers_col
    stats = aggregate_for_ratee(ratee_id)
    lawyers_col().update_one(
        {"user_id": ObjectId(str(ratee_id))},
        {"$set": {
            "rating_avg": stats["avg_overall"],
            "rating_count": stats["count"],
        }},
    )


def edit_rating(*, rating_id: str, rater_id: str, updates: dict) -> dict:
    r = find_rating(rating_id)
    if not r:
        raise NotFoundError("Rating not found.")
    if str(r["rater_id"]) != str(rater_id):
        raise PermissionDeniedError("Only the author can edit.")
    if r.get("edit_window_expires_at") and r["edit_window_expires_at"] < datetime.now(timezone.utc):
        raise BusinessRuleError("Edit window has expired (FR-122).")

    allowed = {
        "overall_score", "review_text",
        "professionalism_score", "communication_score",
        "expertise_score", "punctuality_score", "value_score",
    }
    filtered = {k: v for k, v in updates.items() if k in allowed}
    if not filtered:
        raise ValidationError("No valid fields.")

    updated = update_rating(rating_id, filtered)
    _refresh_lawyer_cache(str(r["ratee_id"]))
    write_audit(
        module="rating", action="edited",
        entity_type="rating", entity_id=r["_id"],
        before_state={k: r.get(k) for k in filtered},
        after_state=filtered,
        actor_id=ObjectId(rater_id),
    )
    return updated


def moderate(*, rating_id: str, status: str, actor_id: str, reason: str | None = None) -> dict:
    r = find_rating(rating_id)
    if not r:
        raise NotFoundError("Rating not found.")
    updated = moderate_rating(rating_id, status)
    log_moderation(rating_id=rating_id, action=status, moderator_id=actor_id, reason=reason)
    _refresh_lawyer_cache(str(r["ratee_id"]))
    write_audit(
        module="rating", action="moderated",
        entity_type="rating", entity_id=r["_id"],
        before_state={"status": r["status"]},
        after_state={"status": status, "reason": reason},
        actor_id=ObjectId(actor_id),
    )
    return updated


def reply_to_rating(*, rating_id: str, lawyer_id: str, response_text: str) -> dict:
    """FR-123 — one public response per review."""
    r = find_rating(rating_id)
    if not r:
        raise NotFoundError("Rating not found.")
    if str(r["ratee_id"]) != str(lawyer_id):
        raise PermissionDeniedError("Only the rated lawyer can reply.")
    if find_response(rating_id):
        raise ConflictError("A response already exists.")

    doc = create_response(
        rating_id=rating_id,
        responder_id=lawyer_id,
        response_text=response_text,
    )
    write_audit(
        module="rating", action="replied",
        entity_type="rating", entity_id=r["_id"],
        actor_id=ObjectId(lawyer_id),
    )
    return doc


def report_rating(*, rating_id: str, reporter_id: str, reason: str) -> dict:
    r = find_rating(rating_id)
    if not r:
        raise NotFoundError("Rating not found.")
    doc = create_report(rating_id=rating_id, reporter_id=reporter_id, reason=reason)
    write_audit(
        module="rating", action="reported",
        entity_type="rating", entity_id=r["_id"],
        after_state={"reason": reason},
        actor_id=ObjectId(reporter_id),
    )
    return doc


def list_reports_for_admin(*, status: str | None = None) -> list[dict]:
    items = list_reports(status=status)
    for it in items:
        it["_id"] = str(it["_id"])
        it["rating_id"] = str(it["rating_id"])
        it["reporter_id"] = str(it["reporter_id"])
    return items


def list_lawyer_ratings(*, lawyer_id: str) -> dict:
    items = list_for_ratee(lawyer_id)
    for it in items:
        it["_id"] = str(it["_id"])
        it["rater_id"] = str(it["rater_id"])
        it["ratee_id"] = str(it["ratee_id"])
        it["interaction_id"] = str(it["interaction_id"])
        
        # ★ FIX 1: Fetch the rater's name
        from models.user import users_col
        rater = users_col().find_one({"_id": ObjectId(it["rater_id"])})
        it["rater_name"] = rater.get("full_name", "Verified Client") if rater else "Verified Client"

        # ★ FIX 2: Fetch the interaction title/context
        it["interaction_title"] = "Legal Service" # Default fallback
        try:
            if it["interaction_type"] == "appointment":
                from models.appointment import find_appointment
                a = find_appointment(it["interaction_id"])
                if a: it["interaction_title"] = a.get("reason") or "Standard Appointment"
            elif it["interaction_type"] == "case":
                from models.case import find_case
                c = find_case(it["interaction_id"])
                if c: it["interaction_title"] = c.get("title") or "Legal Case"
            elif it["interaction_type"] == "consultation":
                from models.consultation import find_consultation
                c = find_consultation(it["interaction_id"])
                if c: it["interaction_title"] = c.get("topic") or "Consultation Session"
        except Exception as e:
            log.warning(f"Failed to fetch interaction title: {e}")

        # Attach reply text
        reply = find_response(str(it["_id"]))
        it["reply"] = reply.get("response_text") if reply else None
            
    stats = aggregate_for_ratee(lawyer_id)
    return {"ratings": items, "stats": stats}