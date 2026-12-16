"""
Daily balance snapshot per wallet — supports FR-44 / NFR-15.
Enables trend analysis + fast reconciliation.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def snapshots_col():
    return get_collection("wallet_balance_snapshots")


def snapshot_wallet_balance(
    *,
    wallet_id,
    balance_minor: int,
    ledger_minor: int,
    currency: str = "ETB",
) -> dict:
    doc = {
        "_id": new_object_id(),
        "wallet_id": ObjectId(str(wallet_id)),
        "balance_minor": balance_minor,          # cached value in `wallets`
        "ledger_minor": ledger_minor,            # recomputed from ledger
        "drift_minor": balance_minor - ledger_minor,
        "currency": currency,
        "created_at": utcnow(),
    }
    snapshots_col().insert_one(doc)
    return doc


def latest_snapshot(wallet_id) -> dict | None:
    return snapshots_col().find_one(
        {"wallet_id": ObjectId(str(wallet_id))},
        sort=[("created_at", -1)],
    )