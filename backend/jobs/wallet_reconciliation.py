"""Celery task — reconcile wallet balances against ledger (FR-44, NFR-15)."""

from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)


@celery.task(
    name="jobs.wallet_reconciliation.reconcile_wallets_job",
    bind=True,
    max_retries=2,
)
def reconcile_wallets_job(self, auto_correct: bool = True) -> dict:
    """Runs hourly via beat. Reconciles cached balances against the ledger."""
    try:
        from services.reconciliation_service import reconcile_all_wallets
        result = reconcile_all_wallets(auto_correct=auto_correct)
        log.info("Scheduled reconciliation: %s", result)
        return result
    except Exception as e:
        log.exception("Reconciliation failed: %s", e)
        raise self.retry(exc=e)


@celery.task(name="jobs.wallet_reconciliation.reconcile_single_wallet")
def reconcile_single_wallet(wallet_id: str, auto_correct: bool = False) -> dict:
    """On-demand reconciliation for a single wallet."""
    from services.reconciliation_service import reconcile_wallet
    return reconcile_wallet(wallet_id, auto_correct=auto_correct)