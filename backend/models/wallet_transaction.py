"""
Immutable wallet ledger — SRS FR-56, NFR-15.

APPEND-ONLY. Never update or delete rows here.
The cached balance in `wallets.balance_minor` is derived from this ledger.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from core.id_generator import generate_wallet_txn_ref
from models.base import new_object_id, utcnow

TXN_TYPES = (
    "credit", "debit",
    "topup", "withdrawal", "transfer",
    "adjustment", "refund",
)
REF_TYPES = (
    "payment", "refund", "withdrawal", "loyalty", "manual",
    "escrow_release", "escrow_lock", "escrow_refund", "arbitration",
)


def ledger_col():
    return get_collection(Collections.WALLET_TRANSACTIONS)


def append_transaction(
    *,
    wallet_id,
    user_id,
    type: str,
    amount_minor: int,
    balance_after_minor: int,
    currency: str = "ETB",
    reference_type: str | None = None,
    reference_id=None,
    description: str | None = None,
    performed_by=None,
    escrow_locked_delta_minor: int = 0,
) -> dict:
    """
    Append-only ledger entry. `amount_minor` is signed
    (positive for credit/topup, negative for debit/withdrawal).
    """
    if type not in TXN_TYPES:
        raise ValueError(f"Invalid type: {type}")
    if reference_type and reference_type not in REF_TYPES:
        raise ValueError(f"Invalid reference_type: {reference_type}")

    doc = {
        "_id": new_object_id(),
        "transaction_ref": generate_wallet_txn_ref(),
        "wallet_id": ObjectId(str(wallet_id)),
        "user_id": ObjectId(str(user_id)),
        "type": type,
        "amount_minor": int(amount_minor),
        "balance_after_minor": int(balance_after_minor),
        "currency": currency,
        "reference_type": reference_type,
        "reference_id": ObjectId(str(reference_id)) if reference_id else None,
        "description": description,
        "performed_by": ObjectId(str(performed_by)) if performed_by else None,
        "escrow_locked_delta_minor": int(escrow_locked_delta_minor),
        "created_at": utcnow(),
    }
    ledger_col().insert_one(doc)
    return doc


def list_for_wallet(
    *,
    wallet_id,
    from_dt=None,
    to_dt=None,
    limit: int = 200,
) -> list[dict]:
    q: dict = {"wallet_id": ObjectId(str(wallet_id))}
    if from_dt or to_dt:
        rng: dict = {}
        if from_dt:
            rng["$gte"] = from_dt
        if to_dt:
            rng["$lte"] = to_dt
        q["created_at"] = rng
    return list(
        ledger_col().find(q).sort("created_at", -1).limit(limit)
    )


def recompute_balance(wallet_id) -> int:
    """
    Recompute the ledger-derived balance by summing all signed amounts.
    Used by reconciliation job (NFR-15).
    """
    pipeline = [
        {"$match": {"wallet_id": ObjectId(str(wallet_id))}},
        {"$group": {"_id": None, "total": {"$sum": "$amount_minor"}}},
    ]
    result = list(ledger_col().aggregate(pipeline))
    return int(result[0]["total"]) if result else 0


def ledger_count_for_wallet(wallet_id) -> int:
    return ledger_col().count_documents({"wallet_id": ObjectId(str(wallet_id))})
