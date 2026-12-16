"""Celery task — polls pending gateway payments for timeout (FR-39)."""

from datetime import datetime, timezone, timedelta

from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)

TIMEOUT_MINUTES = 30
BATCH_LIMIT = 200


@celery.task(
    name="jobs.payment_status_poller.poll_pending_payments",
    bind=True,
    max_retries=2,
)
def poll_pending_payments(self) -> int:
    """Runs every 5 min. Marks stale `pending` payments as failed."""
    from models.payment import list_payments, mark_failed

    cutoff = datetime.now(timezone.utc) - timedelta(minutes=TIMEOUT_MINUTES)
    pending = list_payments(status="pending", limit=BATCH_LIMIT)

    failed = 0
    for p in pending:
        try:
            created_at = p.get("created_at")
            if created_at and created_at < cutoff:
                mark_failed(
                    payment_id=p["_id"],
                    reason="timeout_no_gateway_confirmation",
                )
                failed += 1
        except Exception as e:
            log.exception("Poll failed for payment %s: %s", p.get("_id"), e)

    log.info(
        "Payment poller: %d failed on timeout (of %d pending)",
        failed, len(pending),
    )
    return failed