"""Refund model — SRS FR-40 (with authorization)."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

REFUND_STATUSES = ("requested", "approved", "processed", "rejected")


def refunds_col():
    return get_collection(Collections.REFUNDS)


def create_refund(
    *,
    payment_id,
    amount_minor: int,
    reason: str,
    authorized_by,
) -> dict:
    if amount_minor <= 0:
        raise ValueError("amount_minor must be positive.")
    doc = {
        "_id": new_object_id(),
        "payment_id": ObjectId(str(payment_id)),
        "amount_minor": amount_minor,
        "reason": reason,
        "authorized_by": ObjectId(str(authorized_by)),
        "status": "requested",
        "processed_at": None,
        "created_at": utcnow(),
    }
    refunds_col().insert_one(doc)
    return doc


def find_refund(refund_id) -> dict | None:
    return refunds_col().find_one({"_id": ObjectId(str(refund_id))})


def list_refunds_for_payment(payment_id) -> list[dict]:
    return list(
        refunds_col()
        .find({"payment_id": ObjectId(str(payment_id))})
        .sort("created_at", -1)
    )


def update_refund_status(refund_id, status: str) -> dict | None:
    if status not in REFUND_STATUSES:
        raise ValueError(f"Invalid status: {status}")
    update: dict = {"status": status}
    if status == "processed":
        update["processed_at"] = utcnow()
    refunds_col().update_one({"_id": ObjectId(str(refund_id))}, {"$set": update})
    return find_refund(refund_id)