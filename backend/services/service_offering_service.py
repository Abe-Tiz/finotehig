"""Service offering service — SRS FR-149 → FR-153."""

from bson import ObjectId
from models.base import utcnow
from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError, NotFoundError, PermissionDeniedError,
)
# from core.feature_flags import SCOPE_GLOBAL, is_payments_enabled
from core.logger import get_logger
from models.service_offering import (
    create_offering, find_offering, list_offerings,
    soft_delete, update_offering,
)
from models.service_request import (
    create_request, find_request, list_requests, update_status,
)

# ★ OMNICHANNEL TRIGGER
from services.notification_service import trigger_activity_notification
from core.feature_flags import is_payments_enabled, SCOPE_GLOBAL
from core.database import get_collection
from core.collections import Collections
from datetime import timedelta


log = get_logger(__name__)


# ==================================================================
# Offerings
# ==================================================================
def create_new_offering(*, lawyer_id: str, data: dict) -> dict:
    o = create_offering(
        lawyer_id=lawyer_id,
        title=data["title"], pricing_type=data["pricing_type"],
        price_minor=data["price_minor"],
        currency=data.get("currency", "ETB"),
        description=data.get("description"),
        category_id=data.get("category_id"),
        lead_time_days=data.get("lead_time_days"),
        deliverable_template_url=data.get("deliverable_template_url"),
        terms_of_service=data.get("terms_of_service"),
    )
    write_audit(
        module="service_offering", action="created",
        entity_type="service_offering", entity_id=o["_id"],
        actor_id=ObjectId(lawyer_id),
    )
    return o


def edit_offering(
    *, offering_id: str, updates: dict, actor_id: str, roles: list[str],
) -> dict:
    o = find_offering(offering_id)
    if not o:
        raise NotFoundError("Offering not found.")
    if "admin" not in roles and str(o["lawyer_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    allowed = {
        "title", "description", "category_id", "pricing_type",
        "price_minor", "currency", "lead_time_days",
        "deliverable_template_url", "terms_of_service", "is_active",
    }
    filtered = {k: v for k, v in updates.items() if k in allowed}
    return update_offering(offering_id, filtered)


def deactivate(*, offering_id: str, actor_id: str, roles: list[str]) -> None:
    o = find_offering(offering_id)
    if not o:
        raise NotFoundError("Offering not found.")
    if "admin" not in roles and str(o["lawyer_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    soft_delete(offering_id)



def browse_offerings(*, lawyer_id=None, category_id=None, search=None) -> list[dict]:
    items = list_offerings(
        lawyer_id=lawyer_id, category_id=category_id,
        active_only=True, search=search,
    )
    
    #  1. Check the central payment toggle
    payments_live = is_payments_enabled(SCOPE_GLOBAL)
    
    for it in items:
        it["_id"] = str(it["_id"])
        it["lawyer_id"] = str(it["lawyer_id"])
        
        #  2. Inject Pilot Mode state directly into the payload
        it["is_free_pilot"] = not payments_live
        if not payments_live:
            it["original_price_minor"] = it.get("price_minor")
            it["price_minor"] = 0 # Force 0 so frontend shows "Free"
            
    return items

def offering_detail(*, offering_id: str) -> dict:
    o = find_offering(offering_id)
    if not o:
        raise NotFoundError("Offering not found.")
    o["_id"] = str(o["_id"])
    o["lawyer_id"] = str(o["lawyer_id"])
    return o


# ==================================================================
# Service requests
# ==================================================================
def place_request(*, offering_id: str, customer_id: str, data: dict) -> dict:
    o = find_offering(offering_id)
    if not o:
        raise NotFoundError("Offering not found.")
    if not o.get("is_active"):
        raise BusinessRuleError("Offering is not available.")

    if not data.get("terms_accepted"):
        raise BusinessRuleError("You must accept the service terms (FR-153).")

    invoice_id = None
    if is_payments_enabled(SCOPE_GLOBAL) and int(o.get("price_minor", 0)) > 0:
        from models.invoice import create_invoice
        inv = create_invoice(
            issuer_id=str(o["lawyer_id"]),
            payer_id=customer_id,
            reference_type="service",
            reference_id=offering_id,
            line_items=[{
                "description": f"Service: {o['title']}",
                "qty": 1,
                "unit_price_minor": int(o["price_minor"]),
                "total_minor": int(o["price_minor"]),
            }],
            currency=o.get("currency", "ETB"),
        )
        invoice_id = inv["_id"]

    req = create_request(
        offering_id=offering_id,
        customer_id=customer_id,
        lawyer_id=str(o["lawyer_id"]),
        requirements=data.get("requirements"),
        terms_accepted=True,
        case_id=data.get("case_id"),
        consultation_id=data.get("consultation_id"),
        invoice_id=invoice_id,
        price_minor=int(o.get("price_minor", 0)),
        currency=o.get("currency", "ETB"),
    )

    # ★ TRIGGER OMNICHANNEL NOTIFICATION (Notify the Lawyer)
    trigger_activity_notification(
        actor_id=customer_id,
        recipient_id=str(o["lawyer_id"]),
        action="service.requested",
        entity_name=o["title"],
        extra_data={
            "service_request_id": str(req["_id"]),
            "amount": str(o.get("price_minor", 0) / 100),
            "currency": o.get("currency", "ETB"),
        }
    )

    write_audit(
        module="service_request", action="created",
        entity_type="service_request", entity_id=req["_id"],
        after_state={"offering": o["title"],
                     "invoice_id": str(invoice_id) if invoice_id else None},
        actor_id=ObjectId(customer_id),
    )
    return {"request": req, "invoice_id": str(invoice_id) if invoice_id else None}



def my_requests(*, user_id: str, roles: list[str]) -> list[dict]:
    if "lawyer" in roles:
        items = list_requests(lawyer_id=user_id)
    else:
        items = list_requests(customer_id=user_id)

    if not items:
        return []

    users_col = get_collection(Collections.USERS)
    offerings_col = get_collection(Collections.SERVICE_OFFERINGS)

    # Batch gather ObjectIds to eliminate N+1 queries over network
    user_ids = set()
    offering_ids = set()
    for it in items:
        cid = it.get("customer_id")
        if cid:
            try:
                user_ids.add(ObjectId(str(cid)))
            except Exception:
                pass
        lid = it.get("lawyer_id")
        if lid:
            try:
                user_ids.add(ObjectId(str(lid)))
            except Exception:
                pass
        soid = it.get("service_offering_id")
        if soid:
            try:
                offering_ids.add(ObjectId(str(soid)))
            except Exception:
                pass

    users_map = {}
    if user_ids:
        try:
            for u in users_col.find({"_id": {"$in": list(user_ids)}}, {"full_name": 1}):
                users_map[str(u["_id"])] = u.get("full_name", "")
        except Exception as e:
            log.warning("Failed batch querying users for service requests: %s", e)

    offerings_map = {}
    if offering_ids:
        try:
            for o in offerings_col.find(
                {"_id": {"$in": list(offering_ids)}},
                {"title": 1, "price_minor": 1, "currency": 1}
            ):
                offerings_map[str(o["_id"])] = o
        except Exception as e:
            log.warning("Failed batch querying offerings for service requests: %s", e)

    for it in items:
        it["_id"] = str(it["_id"])
        cid_str = str(it.get("customer_id", ""))
        lid_str = str(it.get("lawyer_id", ""))
        soid_str = str(it.get("service_offering_id", ""))
        it["customer_id"] = cid_str
        it["lawyer_id"] = lid_str
        it["service_offering_id"] = soid_str

        # Enrich Customer & Lawyer Names from in-memory map
        it["customer_name"] = users_map.get(cid_str) or "Unknown Client"
        it["lawyer_name"] = users_map.get(lid_str) or "Legal Advocate"

        # Enrich Offering Title, Price, and Currency from in-memory map
        offering = offerings_map.get(soid_str)
        if offering:
            it["offering_title"] = offering.get("title", "Legal Service Request")
            it["price_minor"] = offering.get("price_minor", 0)
            it["currency"] = offering.get("currency", "ETB")
        else:
            it["offering_title"] = "Legal Service Request"
            it["price_minor"] = 0
            it["currency"] = "ETB"

        # ESCROW: Determine escrow safeguarding state
        p_status = str(it.get("payment_status", "unpaid")).lower()
        s_status = str(it.get("status", "requested")).lower()
        if p_status == "paid":
            if s_status == "completed":
                it["escrow_status"] = it.get("escrow_status") or "released"
            else:
                it["escrow_status"] = it.get("escrow_status", "funding_error")
        else:
            it["escrow_status"] = "unfunded"

    return items

def request_detail(*, request_id: str, actor_id: str, roles: list[str]) -> dict:
    r = find_request(request_id)
    if not r:
        raise NotFoundError("Service request not found.")
    if "admin" not in roles and str(r["customer_id"]) != str(actor_id) \
            and str(r["lawyer_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    r["_id"] = str(r["_id"])
    cid_str = str(r.get("customer_id", ""))
    lid_str = str(r.get("lawyer_id", ""))
    soid_str = str(r.get("service_offering_id", ""))
    r["customer_id"] = cid_str
    r["lawyer_id"] = lid_str
    r["service_offering_id"] = soid_str

    users_col = get_collection(Collections.USERS)
    offerings_col = get_collection(Collections.SERVICE_OFFERINGS)

    try:
        cust = users_col.find_one({"_id": ObjectId(cid_str)}, {"full_name": 1})
        r["customer_name"] = cust.get("full_name", "Unknown Client") if cust else "Unknown Client"
    except Exception:
        r["customer_name"] = "Unknown Client"

    try:
        lawyer = users_col.find_one({"_id": ObjectId(lid_str)}, {"full_name": 1})
        r["lawyer_name"] = lawyer.get("full_name", "Legal Advocate") if lawyer else "Legal Advocate"
    except Exception:
        r["lawyer_name"] = "Legal Advocate"

    try:
        offering = offerings_col.find_one({"_id": ObjectId(soid_str)}, {"title": 1, "price_minor": 1, "currency": 1})
        if offering:
            r["offering_title"] = offering.get("title", "Legal Service Request")
            r["price_minor"] = offering.get("price_minor", 0)
            r["currency"] = offering.get("currency", "ETB")
        else:
            r["offering_title"] = "Legal Service Request"
            r["price_minor"] = 0
            r["currency"] = "ETB"
    except Exception:
        r["offering_title"] = "Legal Service Request"
        r["price_minor"] = 0
        r["currency"] = "ETB"

    p_status = str(r.get("payment_status", "unpaid")).lower()
    s_status = str(r.get("status", "requested")).lower()
    if p_status == "paid":
        if s_status == "completed":
            r["escrow_status"] = r.get("escrow_status") or "released"
        else:
            r["escrow_status"] = r.get("escrow_status", "funding_error")
    else:
        r["escrow_status"] = "unfunded"

    return r



def update_request_status(
    *, request_id: str, status: str, actor_id: str, roles: list[str], 
    reason: str = None, deliverable_url: str = None, rating: int = None, review: str = None
) -> dict:
    r = find_request(request_id)
    if not r: 
        raise NotFoundError("Service request not found.")

    if status == "disputed":
        raise ValidationError("Open a dispute through the escrow dispute action.")
    
    is_lawyer = str(r["lawyer_id"]) == str(actor_id)
    is_customer = str(r["customer_id"]) == str(actor_id)
    
    if "admin" not in roles and not is_lawyer and not is_customer:
        raise PermissionDeniedError("Access denied.")

    # Permissions based on stage
    if status in ("accepted", "rejected", "in_progress", "delivered"):
        if "admin" not in roles and not is_lawyer: 
            raise PermissionDeniedError("Only the lawyer can perform this transition.")
    if status == "completed":
        if "admin" not in roles and not is_customer: 
            raise PermissionDeniedError("Only the customer can confirm completion.")
        if str(r.get("payment_status", "")).lower() == "paid":
            raise PermissionDeniedError("Paid requests must be completed through the escrow confirmation flow.")

    updates = {"status": status, "updated_at": utcnow()}
    
    # ★ NEW: Calculate Due Date when accepted
    if status == "accepted":
        updates["accepted_at"] = utcnow()
        
        # Fetch the offering to get the lead_time_days
        offering = get_collection(Collections.SERVICE_OFFERINGS).find_one({"_id": ObjectId(str(r["service_offering_id"]))})
        if offering and offering.get("lead_time_days"):
            lead_days = offering.get("lead_time_days")
            updates["due_date"] = utcnow() + timedelta(days=lead_days)
            
    if status == "rejected" and reason:
        updates["rejection_reason"] = reason
    elif status == "delivered":
        updates["delivered_at"] = utcnow()
        updates["inspection_deadline"] = utcnow() + timedelta(days=3)  # Configured 3-day customer review period
        if str(r.get("payment_status", "")).lower() == "paid" and r.get("escrow_status") == "held":
            updates["escrow_status"] = "awaiting_review"
        if deliverable_url:
            updates["deliverable_url"] = deliverable_url
    elif status == "completed":
        if rating is not None: updates["rating"] = rating
        if review: updates["review"] = review

    # Update DB
    get_collection(Collections.SERVICE_REQUESTS).update_one(
        {"_id": ObjectId(str(request_id))}, {"$set": updates}
    )
    updated = find_request(request_id)

    # Notify the other party
    recipient_id = r["customer_id"] if is_lawyer else r["lawyer_id"]
    offering_title = r.get("offering_title") or "Service Request"
    
    from services.notification_service import trigger_activity_notification
    trigger_activity_notification(
        actor_id=actor_id, recipient_id=recipient_id, action=f"service.{status}", entity_name=offering_title,
        extra_data={"service_request_id": str(r["_id"]), "status": status.capitalize(), "reason": reason or ""}
    )

    write_audit(
        module="service_request", action=f"status_{status}", entity_type="service_request", 
        entity_id=r["_id"], before_state={"status": r["status"]}, after_state={"status": status}, 
        actor_id=ObjectId(actor_id)
    )
    return updated



def upload_deliverable(*, request_id: str, file_obj, filename: str) -> str:
    """Saves the deliverable file and returns the URL."""
    import os
    from werkzeug.utils import secure_filename
    folder = "static/uploads/deliverables"
    os.makedirs(folder, exist_ok=True)
    safe_name = secure_filename(f"{request_id}_{filename}")
    filepath = os.path.join(folder, safe_name)
    file_obj.save(filepath)
    return f"/{filepath}"




def get_lawyer_service_stats(lawyer_id: str) -> dict:
    offerings_col = get_collection(Collections.SERVICE_OFFERINGS)
    requests_col = get_collection(Collections.SERVICE_REQUESTS)
    invoices_col = get_collection(Collections.INVOICES)

    lawyer_oid = ObjectId(str(lawyer_id))
    
    # 1. Total active offerings
    total_offerings = offerings_col.count_documents({"lawyer_id": lawyer_oid, "is_active": True})

    # 2. Request breakdown
    pipeline = [{"$match": {"lawyer_id": lawyer_oid}}, {"$group": {"_id": "$status", "count": {"$sum": 1}}}]
    req_res = list(requests_col.aggregate(pipeline))
    req_stats = {r["_id"]: r["count"] for r in req_res}
    
    total_requests = sum(req_stats.values())
    pending_requests = req_stats.get("requested", 0) + req_stats.get("pending", 0)
    
    # ★ FIX: Include in_progress and delivered in the "Accepted" count
    accepted_requests = (
        req_stats.get("accepted", 0) +
        req_stats.get("in_progress", 0) +
        req_stats.get("delivered", 0) +
        req_stats.get("completed", 0)
    )

    # 3. Revenue calculation
    total_revenue_minor = 0
    
    # Try finding invoices first (for real payments)
    pipeline_rev = [
        {"$match": {
            "issuer_id": {"$in": [lawyer_oid, str(lawyer_id)]},
            "status": {"$in": ["paid", "issued", "unpaid", "pending"]} 
        }},
        {"$group": {"_id": None, "total_revenue": {"$sum": "$total_minor"}}}
    ]
    rev_res = list(invoices_col.aggregate(pipeline_rev))
    if rev_res and rev_res[0].get("total_revenue"):
        total_revenue_minor = rev_res[0]["total_revenue"]
    else:
        # Fallback for Pilot Mode: Sum the prices of all accepted/delivered/completed jobs
        accepted_reqs = list(requests_col.find({
            "lawyer_id": {"$in": [lawyer_oid, str(lawyer_id)]},
            "status": {"$in": ["accepted", "in_progress", "delivered", "completed"]}
        }))
        
        for req in accepted_reqs:
            offering = offerings_col.find_one({"_id": req.get("service_offering_id")})
            if offering:
                total_revenue_minor += offering.get("price_minor", 0)

    return {
        "total_offerings": total_offerings,
        "total_requests": total_requests,
        "pending_requests": pending_requests,
        "accepted_requests": accepted_requests,
        "total_revenue_minor": total_revenue_minor,
    }
