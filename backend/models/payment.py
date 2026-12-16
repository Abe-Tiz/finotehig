"""
Payment model — SRS §3.5 (FR-38, FR-39).
One-time payments only. Multiple partial payments can accumulate toward an invoice.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from core.id_generator import generate_payment_reference
from models.base import new_object_id, utcnow

PAYMENT_METHODS = ("card", "mobile_money", "bank", "wallet")
PAYMENT_STATUSES = ("initiated", "pending", "success", "failed", "refunded")


def payments_col():
    return get_collection(Collections.PAYMENTS)


def create_payment(
    *,
    invoice_id,
    payer_id,
    amount_minor: int,
    currency: str,
    method: str,
    gateway: str | None = None,
    gateway_txn_id: str | None = None,
    status: str = "initiated",
    pilot_mode: bool = False,
) -> dict:
    if method not in PAYMENT_METHODS:
        raise ValueError(f"Invalid method: {method}")
    if status not in PAYMENT_STATUSES:
        raise ValueError(f"Invalid status: {status}")
    if amount_minor <= 0:
        raise ValueError("amount_minor must be positive.")

    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "payment_reference": generate_payment_reference(),
        "invoice_id": ObjectId(str(invoice_id)),
        "payer_id": ObjectId(str(payer_id)),
        "amount_minor": amount_minor,
        "currency": currency,
        "method": method,
        "gateway": gateway,
        "gateway_txn_id": gateway_txn_id,
        "status": status,
        "paid_at": now if status == "success" else None,
        "failure_reason": None,
        "pilot_mode": pilot_mode,
        "created_at": now,
    }
    payments_col().insert_one(doc)
    return doc


def find_payment(payment_id) -> dict | None:
    return payments_col().find_one({"_id": ObjectId(str(payment_id))})


def find_by_reference(reference: str) -> dict | None:
    return payments_col().find_one({"payment_reference": reference})


def list_payments_for_invoice(invoice_id) -> list[dict]:
    return list(
        payments_col()
        .find({"invoice_id": ObjectId(str(invoice_id))})
        .sort("created_at", -1)
    )


def list_payments(
    *,
    payer_id=None,
    status=None,
    method=None,
    limit: int = 100,
) -> list[dict]:
    q: dict = {}
    if payer_id:
        q["payer_id"] = ObjectId(str(payer_id))
    if status:
        q["status"] = status
    if method:
        q["method"] = method
    return list(payments_col().find(q).sort("created_at", -1).limit(limit))


def mark_success(*, payment_id, gateway_txn_id: str | None = None) -> dict | None:
    now = utcnow()
    update: dict = {"status": "success", "paid_at": now}
    if gateway_txn_id:
        update["gateway_txn_id"] = gateway_txn_id
    payments_col().update_one(
        {"_id": ObjectId(str(payment_id)), "status": {"$in": ["initiated", "pending"]}},
        {"$set": update},
    )
    return find_payment(payment_id)


def mark_failed(*, payment_id, reason: str) -> dict | None:
    payments_col().update_one(
        {"_id": ObjectId(str(payment_id)), "status": {"$in": ["initiated", "pending"]}},
        {"$set": {"status": "failed", "failure_reason": reason}},
    )
    return find_payment(payment_id)


def mark_refunded(payment_id) -> dict | None:
    payments_col().update_one(
        {"_id": ObjectId(str(payment_id)), "status": "success"},
        {"$set": {"status": "refunded"}},
    )
    return find_payment(payment_id)