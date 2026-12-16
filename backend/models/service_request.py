"""Service requests — SRS FR-150 → FR-153."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

REQ_STATUSES = (
    "requested", "accepted", "rejected",
    "in_progress", "delivered", "completed", "cancelled",
)


def requests_col():
    return get_collection(Collections.SERVICE_REQUESTS)


def create_request(
    *, offering_id, customer_id, lawyer_id,
    requirements: str | None = None,
    terms_accepted: bool = False,
    case_id=None, consultation_id=None, invoice_id=None,
    price_minor: int = 0, currency: str = "ETB",
) -> dict:
    doc = {
        "_id": new_object_id(),
        "service_offering_id": ObjectId(str(offering_id)),
        "customer_id": ObjectId(str(customer_id)),
        "lawyer_id": ObjectId(str(lawyer_id)),
        "case_id": ObjectId(str(case_id)) if case_id else None,
        "consultation_id": ObjectId(str(consultation_id)) if consultation_id else None,
        "invoice_id": ObjectId(str(invoice_id)) if invoice_id else None,
        "status": "requested",
        "payment_status": "unpaid",
        "escrow_status": "unfunded",
        "requirements": requirements,
        "price_minor": int(price_minor),
        "currency": currency or "ETB",
        "terms_accepted": terms_accepted,
        "accepted_at": None,
        "delivered_at": None,
        "created_at": utcnow(),
    }
    requests_col().insert_one(doc)
    return doc


def find_request(rid) -> dict | None:
    return requests_col().find_one({"_id": ObjectId(str(rid))})


def list_requests(
    *, customer_id=None, lawyer_id=None, status=None, limit: int = 100,
) -> list[dict]:
    q: dict = {}
    if customer_id:
        q["customer_id"] = ObjectId(str(customer_id))
    if lawyer_id:
        q["lawyer_id"] = ObjectId(str(lawyer_id))
    if status:
        q["status"] = status
    return list(requests_col().find(q).sort("created_at", -1).limit(limit))


def update_status(rid, status: str) -> dict | None:
    if status not in REQ_STATUSES:
        raise ValueError("Invalid status.")
    update: dict = {"status": status}
    if status == "accepted":
        update["accepted_at"] = utcnow()
    if status == "delivered":
        update["delivered_at"] = utcnow()
    requests_col().update_one({"_id": ObjectId(str(rid))}, {"$set": update})
    return find_request(rid)


def link_invoice(rid, invoice_id) -> None:
    requests_col().update_one(
        {"_id": ObjectId(str(rid))},
        {"$set": {"invoice_id": ObjectId(str(invoice_id))}},
    )
