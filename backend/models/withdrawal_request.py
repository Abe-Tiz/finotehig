"""Withdrawal request — SRS FR-52, FR-58."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

WITHDRAWAL_STATUSES = ("requested", "approved", "rejected", "processed")
DESTINATION_TYPES = ("bank", "mobile_money")


def withdrawals_col():
    return get_collection(Collections.WITHDRAWAL_REQUESTS)


def create_withdrawal(
    *,
    lawyer_id,
    wallet_id,
    amount_minor: int,
    destination_type: str,
    destination_details: dict,
    currency: str = "ETB",
) -> dict:
    if destination_type not in DESTINATION_TYPES:
        raise ValueError(f"Invalid destination_type: {destination_type}")
    if amount_minor <= 0:
        raise ValueError("amount_minor must be positive.")

    doc = {
        "_id": new_object_id(),
        "lawyer_id": ObjectId(str(lawyer_id)),
        "wallet_id": ObjectId(str(wallet_id)),
        "amount_minor": amount_minor,
        "currency": currency,
        "destination_type": destination_type,
        "destination_details": destination_details,
        "status": "requested",
        "reviewed_by": None,
        "reviewed_at": None,
        "rejection_reason": None,
        "created_at": utcnow(),
    }
    withdrawals_col().insert_one(doc)
    return doc


def find_withdrawal(wid) -> dict | None:
    return withdrawals_col().find_one({"_id": ObjectId(str(wid))})


def list_withdrawals(
    *,
    lawyer_id=None,
    status=None,
    limit: int = 100,
) -> list[dict]:
    q: dict = {}
    if lawyer_id:
        q["lawyer_id"] = ObjectId(str(lawyer_id))
    if status:
        q["status"] = status
    return list(withdrawals_col().find(q).sort("created_at", -1).limit(limit))


def update_status(
    withdrawal_id,
    *,
    status: str,
    reviewed_by=None,
    rejection_reason: str | None = None,
) -> dict | None:
    if status not in WITHDRAWAL_STATUSES:
        raise ValueError(f"Invalid status: {status}")
    update: dict = {"status": status}
    if reviewed_by:
        update["reviewed_by"] = ObjectId(str(reviewed_by))
        update["reviewed_at"] = utcnow()
    if rejection_reason:
        update["rejection_reason"] = rejection_reason
    withdrawals_col().update_one(
        {"_id": ObjectId(str(withdrawal_id))}, {"$set": update}
    )
    return find_withdrawal(withdrawal_id)