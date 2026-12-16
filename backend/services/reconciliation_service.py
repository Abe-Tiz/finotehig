"""
Wallet reconciliation — SRS FR-44, NFR-15.
Ensures cached wallet balance equals the ledger-sum. Detects drift.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from models.wallet import find_wallet, mark_reconciled, set_balance
from models.wallet_transaction import (
    ledger_count_for_wallet,
    recompute_balance,
)
from models.ledger_balance import snapshot_wallet_balance

log = get_logger(__name__)


def reconcile_wallet(wallet_id, *, auto_correct: bool = False) -> dict:
    w = find_wallet(wallet_id)
    if not w:
        return {"wallet_id": str(wallet_id), "error": "not_found"}

    cached = int(w["balance_minor"])
    ledger = recompute_balance(wallet_id)
    drift = cached - ledger
    txn_count = ledger_count_for_wallet(wallet_id)

    snapshot_wallet_balance(
        wallet_id=wallet_id,
        balance_minor=cached,
        ledger_minor=ledger,
        currency=w["currency"],
    )

    if drift != 0:
        log.warning(
            "Wallet drift detected: wallet=%s cached=%d ledger=%d drift=%d",
            wallet_id, cached, ledger, drift,
        )
        if auto_correct:
            set_balance(wallet_id, ledger)
            log.info("Auto-corrected wallet %s to ledger value %d", wallet_id, ledger)

    mark_reconciled(wallet_id)
    return {
        "wallet_id": str(wallet_id),
        "cached_minor": cached,
        "ledger_minor": ledger,
        "drift_minor": drift,
        "transactions": txn_count,
        "auto_corrected": bool(auto_correct and drift != 0),
    }


def reconcile_all_wallets(*, auto_correct: bool = False, batch_limit: int = 1000) -> dict:
    wallets_col = get_collection(Collections.WALLETS)
    total = 0
    drifted = 0
    corrected = 0

    for w in wallets_col.find({}, {"_id": 1}):
        if total >= batch_limit:
            break
        result = reconcile_wallet(w["_id"], auto_correct=auto_correct)
        total += 1
        if result.get("drift_minor", 0) != 0:
            drifted += 1
            if result.get("auto_corrected"):
                corrected += 1

    log.info("Reconciliation done: %d scanned, %d drifted, %d corrected",
             total, drifted, corrected)
    return {
        "scanned": total,
        "drifted": drifted,
        "corrected": corrected,
        "auto_correct": auto_correct,
    }