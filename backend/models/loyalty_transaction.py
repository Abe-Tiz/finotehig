"""Loyalty transactions — SRS FR-91, FR-94."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from models.base import new_object_id, utcnow

log = get_logger(__name__)


def txns_col():
    return get_collection(Collections.LOYALTY_TRANSACTIONS)


# def append_loyalty_txn(
#     *,
#     user_id,
#     type: str,              # earn | redeem | adjust | penalty
#     points: int,
#     balance_after: int,
#     reason: str,
#     reference_type: str | None = None,
#     reference_id=None,
# ) -> dict:
#     """
#     Record a loyalty transaction in the ledger.
    
#     NOTE: We intentionally removed the strict `VALID_REASONS` validation.
#     The `reason` field is now open-ended so that new business logic 
#     (e.g., 'lawyer.case_completed') never crashes the background sync job.
#     """
#     if not reason or not isinstance(reason, str):
#         log.warning(f"Invalid empty reason provided for user {user_id}. Defaulting to 'unknown'.")
#         reason = "unknown"

#     now = utcnow()
#     doc = {
#         "_id": new_object_id(),
#         "user_id": ObjectId(str(user_id)),
#         "type": type,
#         "points": int(points),
#         "balance_after": int(balance_after),
#         "reason": reason,
#         "reference_type": reference_type,
#         "reference_id": ObjectId(str(reference_id)) if reference_id else None,
#         "created_at": now,
#     }
    
#     txns_col().insert_one(doc)
    
#     log.debug(f"Loyalty TXN: {type} {points} pts for {user_id} (Reason: {reason})")
#     return doc


def append_loyalty_txn(
    *,
    user_id,
    type: str,              # earn | redeem | adjust | penalty
    points: int,
    balance_after: int,
    reason: str,
    reference_type: str | None = None,
    reference_id=None,
) -> dict:
    
    if not reason or not isinstance(reason, str):
        log.warning(f"Invalid empty reason provided for user {user_id}. Defaulting to 'unknown'.")
        reason = "unknown"

    now = utcnow()
    doc = {
        "_id": new_object_id(),
        # ✅ FIX: Generate a unique transaction_ref to satisfy the unique index
        "transaction_ref": str(new_object_id()), 
        "user_id": ObjectId(str(user_id)),
        "type": type,
        "points": int(points),
        "balance_after": int(balance_after),
        "reason": reason,
        "reference_type": reference_type,
        "reference_id": ObjectId(str(reference_id)) if reference_id else None,
        "created_at": now,
    }
    
    txns_col().insert_one(doc)
    
    log.debug(f"Loyalty TXN: {type} {points} pts for {user_id} (Reason: {reason})")
    return doc



def list_for_user(user_id, limit: int = 100) -> list[dict]:
    return list(
        txns_col()
        .find({"user_id": ObjectId(str(user_id))})
        .sort("created_at", -1)
        .limit(limit)
    )

def recompute_balance(user_id) -> int:
    pipeline = [
        {"$match": {"user_id": ObjectId(str(user_id))}},
        {"$group": {"_id": None, "total": {"$sum": "$points"}}},
    ]
    result = list(txns_col().aggregate(pipeline))
    return int(result[0]["total"]) if result else 0
