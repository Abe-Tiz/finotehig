"""
Wallet model — SRS §3.6 (FR-48 → FR-59).
The cached `balance_minor` is authoritative only when consistent with
the immutable ledger. Reconciliation job detects drift.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from core.exceptions import BusinessRuleError
from models.base import new_object_id, utcnow


def wallets_col():
    return get_collection(Collections.WALLETS)


def create_wallet_for_user(*, user_id, currency: str = "ETB") -> dict:
    """Idempotent — returns existing if present."""
    existing = wallets_col().find_one({"user_id": ObjectId(str(user_id))})
    if existing:
        return existing

    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "user_id": ObjectId(str(user_id)),
        "balance_minor": 0,
        "escrow_locked_minor": 0,
        "pending_withdrawal_minor": 0,
        "lifetime_earnings_minor": 0,
        "currency": currency,
        "status": "active",
        "frozen_reason": None,
        "last_reconciled_at": None,
        "created_at": now,
        "updated_at": now,
    }
    wallets_col().insert_one(doc)
    return doc


def find_wallet_by_user(user_id) -> dict | None:
    return wallets_col().find_one({"user_id": ObjectId(str(user_id))})


def find_wallet(wallet_id) -> dict | None:
    return wallets_col().find_one({"_id": ObjectId(str(wallet_id))})


def set_status(wallet_id, status: str, reason: str | None = None) -> dict | None:
    if status not in ("active", "frozen", "closed"):
        raise ValueError(f"Invalid status: {status}")
    update: dict = {"status": status, "updated_at": utcnow()}
    if status == "frozen":
        update["frozen_reason"] = reason
    elif status == "active":
        update["frozen_reason"] = None
    wallets_col().update_one({"_id": ObjectId(str(wallet_id))}, {"$set": update})
    return find_wallet(wallet_id)


def set_balance(wallet_id, new_balance_minor: int) -> None:
    """Used only by ledger service after a successful transaction."""
    wallets_col().update_one(
        {"_id": ObjectId(str(wallet_id))},
        {"$set": {"balance_minor": new_balance_minor, "updated_at": utcnow()}},
    )


def atomic_lock_escrow(wallet_id, amount_minor: int) -> None:
    """Atomically increment escrow locked funds."""
    wallet_id = ObjectId(str(wallet_id))
    wallet = wallets_col().find_one({"_id": wallet_id}, {"escrow_locked_minor": 1})
    if not wallet:
        raise BusinessRuleError("Wallet not found while funding escrow.")

    cached_locked = wallet.get("escrow_locked_minor")
    cache_is_valid = isinstance(cached_locked, int) and not isinstance(cached_locked, bool) and cached_locked >= 0
    # Legacy/corrupt cache values are repaired only from the append-only
    # request escrow ledger. Never guess zero if there are older locks.
    if not cache_is_valid:
        ledger = get_collection(Collections.WALLET_TRANSACTIONS)
        totals = list(ledger.aggregate([
            {"$match": {"wallet_id": wallet_id}},
            {"$group": {"_id": None, "locked_minor": {
                "$sum": {"$ifNull": ["$escrow_locked_delta_minor", 0]}
            }}},
        ]))
        ledger_locked = int(totals[0].get("locked_minor") or 0) if totals else 0
        if ledger_locked < 0:
            raise BusinessRuleError("Wallet escrow ledger is negative and requires administrator reconciliation.")
        cache_filter = {"_id": wallet_id}
        if "escrow_locked_minor" not in wallet:
            cache_filter["escrow_locked_minor"] = {"$exists": False}
        else:
            cache_filter["escrow_locked_minor"] = cached_locked
        wallets_col().update_one(
            cache_filter,
            {"$set": {"escrow_locked_minor": ledger_locked, "updated_at": utcnow()}},
        )

    result = wallets_col().update_one(
        {"_id": wallet_id, "escrow_locked_minor": {"$gte": 0}},
        {"$inc": {"escrow_locked_minor": int(amount_minor)}, "$set": {"updated_at": utcnow()}},
    )
    if result.modified_count != 1:
        latest = wallets_col().find_one({"_id": wallet_id}, {"escrow_locked_minor": 1}) or {}
        raise BusinessRuleError(
            "Wallet escrow balance needs reconciliation before funding "
            f"(cached value: {latest.get('escrow_locked_minor', 'missing')!r})."
        )


def atomic_release_escrow(wallet_id, amount_minor: int) -> None:
    """
    Atomically release funds from escrow to available balance and increment lifetime earnings.
    """
    result = wallets_col().update_one(
        {"_id": ObjectId(str(wallet_id)), "escrow_locked_minor": {"$gte": int(amount_minor)}},
        {
            "$inc": {
                "balance_minor": int(amount_minor),
                "escrow_locked_minor": -int(amount_minor),
                "lifetime_earnings_minor": int(amount_minor),
            },
            "$set": {"updated_at": utcnow()},
        },
    )
    if result.modified_count != 1:
        raise BusinessRuleError("Insufficient locked escrow balance for release.")


def atomic_refund_escrow(wallet_id, amount_minor: int) -> None:
    """
    Atomically decrement escrow locked funds upon refund without modifying available balance.
    """
    result = wallets_col().update_one(
        {"_id": ObjectId(str(wallet_id)), "escrow_locked_minor": {"$gte": int(amount_minor)}},
        {
            "$inc": {"escrow_locked_minor": -int(amount_minor)},
            "$set": {"updated_at": utcnow()},
        },
    )
    if result.modified_count != 1:
        raise BusinessRuleError("Insufficient locked escrow balance for refund allocation.")


def mark_reconciled(wallet_id) -> None:
    wallets_col().update_one(
        {"_id": ObjectId(str(wallet_id))},
        {"$set": {"last_reconciled_at": utcnow()}},
    )
