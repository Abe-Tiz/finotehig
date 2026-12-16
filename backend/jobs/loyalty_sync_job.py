"""Celery task — Sync business activities to Loyalty Points."""

from datetime import datetime, timezone, timedelta
from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from jobs.celery_app import celery
from services import loyalty_service


log = get_logger(__name__)

def _is_processed(entity_type: str, entity_id: str, event_type: str) -> bool:
    """Check if we already awarded points for this specific event."""
    col = get_collection(Collections.LOYALTY_PROCESSED_EVENTS)
    return bool(col.find_one({
        "entity_type": entity_type,
        "entity_id": str(entity_id),
        "event_type": event_type
    }))

def _mark_processed(entity_type: str, entity_id: str, event_type: str, user_id: str):
    """Mark an event as processed so we don't award points twice."""
    col = get_collection(Collections.LOYALTY_PROCESSED_EVENTS)
    col.insert_one({
        "entity_type": entity_type,
        "entity_id": str(entity_id),
        "event_type": event_type,
        "user_id": str(user_id),
        "created_at": datetime.now(timezone.utc)
    })

@celery.task(name="jobs.loyalty_sync_job.sync_all")
def sync_all():
    """
    Scans the database for new completed activities and awards points.
    Runs every 1 minute via Celery Beat.
    Automatically triggers tier recalculation for affected users.
    """


    #  Import the single user recalculation task
    from jobs.loyalty_tier_recalc import recompute_single_user

    log.info("🔄 Starting Loyalty Activity Sync...")
    
    yesterday = datetime.now(timezone.utc) - timedelta(days=1)
    awarded_count = 0
    
    #  Track users who got new points so we can update their tiers
    affected_users = set()

    # =========================================================
    # 1. CASES (Status: 'closed')
    # =========================================================
    cases = get_collection(Collections.CASES).find({
        "status": "closed",
        "updated_at": {"$gte": yesterday}
    })
    for case in cases:
        case_id = str(case["_id"])
        lawyer_id = str(case.get("lawyer_id"))
        customer_id = str(case.get("customer_id"))
        
        # Award Lawyer
        if lawyer_id and not _is_processed("case", case_id, "lawyer.case_completed"):
            loyalty_service.earn(
                user_id=lawyer_id, role="lawyer", action="lawyer.case_completed",
                reference_type="case", reference_id=case_id
            )
            _mark_processed("case", case_id, "lawyer.case_completed", lawyer_id)
            affected_users.add(lawyer_id)
            awarded_count += 1

        # Award Customer
        if customer_id and not _is_processed("case", case_id, "customer.case_closed"):
            loyalty_service.earn(
                user_id=customer_id, role="customer", action="customer.case_closed",
                reference_type="case", reference_id=case_id
            )
            _mark_processed("case", case_id, "customer.case_closed", customer_id)
            affected_users.add(customer_id)
            awarded_count += 1

    # =========================================================
    # 2. APPOINTMENTS (Status: 'completed')
    # =========================================================
    appts = get_collection(Collections.APPOINTMENTS).find({
        "status": "completed",
        "updated_at": {"$gte": yesterday}
    })
    for appt in appts:
        appt_id = str(appt["_id"])
        lawyer_id = str(appt.get("lawyer_id"))
        customer_id = str(appt.get("customer_id"))
        
        if lawyer_id and not _is_processed("appointment", appt_id, "lawyer.appointment_completed"):
            loyalty_service.earn(
                user_id=lawyer_id, role="lawyer", action="lawyer.appointment_completed",
                reference_type="appointment", reference_id=appt_id
            )
            _mark_processed("appointment", appt_id, "lawyer.appointment_completed", lawyer_id)
            affected_users.add(lawyer_id)
            awarded_count += 1
            
        if customer_id and not _is_processed("appointment", appt_id, "customer.appointment_attended"):
            loyalty_service.earn(
                user_id=customer_id, role="customer", action="customer.appointment_attended",
                reference_type="appointment", reference_id=appt_id
            )
            _mark_processed("appointment", appt_id, "customer.appointment_attended", customer_id)
            affected_users.add(customer_id)
            awarded_count += 1

    # =========================================================
    # 3. CONSULTATIONS (Status: 'completed')
    # =========================================================
    consults = get_collection(Collections.CONSULTATIONS).find({
        "status": "completed",
        "updated_at": {"$gte": yesterday}
    })
    for cons in consults:
        consult_id = str(cons["_id"])
        lawyer_id = str(cons.get("lawyer_id"))
        
        if lawyer_id and not _is_processed("consultation", consult_id, "lawyer.consultation_completed"):
            loyalty_service.earn(
                user_id=lawyer_id, role="lawyer", action="lawyer.consultation_completed",
                reference_type="consultation", reference_id=consult_id
            )
            _mark_processed("consultation", consult_id, "lawyer.consultation_completed", lawyer_id)
            affected_users.add(lawyer_id)
            awarded_count += 1

    # =========================================================
    # 4. SERVICE REQUESTS (Status: 'completed')
    # =========================================================
    requests = get_collection(Collections.SERVICE_REQUESTS).find({
        "status": "completed",
        "updated_at": {"$gte": yesterday}
    })
    for req in requests:
        req_id = str(req["_id"])
        lawyer_id = str(req.get("lawyer_id"))
        customer_id = str(req.get("customer_id"))
        
        if lawyer_id and not _is_processed("service_request", req_id, "lawyer.service_completed"):
            loyalty_service.earn(
                user_id=lawyer_id, role="lawyer", action="lawyer.service_completed",
                reference_type="service_request", reference_id=req_id
            )
            _mark_processed("service_request", req_id, "lawyer.service_completed", lawyer_id)
            affected_users.add(lawyer_id)
            awarded_count += 1
            
        if customer_id and not _is_processed("service_request", req_id, "customer.service_completed"):
            loyalty_service.earn(
                user_id=customer_id, role="customer", action="customer.service_completed",
                reference_type="service_request", reference_id=req_id
            )
            _mark_processed("service_request", req_id, "customer.service_completed", customer_id)
            affected_users.add(customer_id)
            awarded_count += 1

    # =========================================================
    # 5. RATINGS (Check for new 5-star, 4-star, or low ratings)
    # =========================================================
    ratings = get_collection(Collections.RATINGS).find({
        "created_at": {"$gte": yesterday}
    })
    for rating in ratings:
        rating_id = str(rating["_id"])
        lawyer_id = str(rating.get("ratee_id"))
        score = int(rating.get("score", 0))
        
        action = None
        if score == 5: action = "lawyer.rating_5_star"
        elif score == 4: action = "lawyer.rating_4_star"
        elif score <= 2: action = "lawyer.rating_low"
        
        if action and lawyer_id and not _is_processed("rating", rating_id, action):
            loyalty_service.earn(
                user_id=lawyer_id, role="lawyer", action=action,
                reference_type="rating", reference_id=rating_id
            )
            _mark_processed("rating", rating_id, action, lawyer_id)
            affected_users.add(lawyer_id)
            awarded_count += 1

    # =========================================================
    # 6. AUTOMATIC TIER RECALCULATION
    # =========================================================
    if affected_users:
        log.info(f"⚡ Triggering tier recalculation for {len(affected_users)} affected users...")
        for uid in affected_users:
            # Queue the single user tier recalculation task in the background
            from jobs.dispatch import dispatch
            dispatch(recompute_single_user, uid)

    log.info(f" Loyalty Sync finished. Awarded {awarded_count} new point transactions.")
    return {"awarded": awarded_count, "users_updated": len(affected_users)}
