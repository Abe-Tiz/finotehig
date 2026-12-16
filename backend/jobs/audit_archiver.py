"""Celery task — archives old audit logs to cold storage (NFR-12)."""

from datetime import datetime, timezone, timedelta

from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)

RETENTION_DAYS = 90
ARCHIVE_BATCH_SIZE = 5000


@celery.task(
    name="jobs.audit_archiver.archive_old_logs",
    bind=True,
    max_retries=2,
)
def archive_old_logs(self) -> dict:
    """Runs weekly via beat. Moves audit logs older than RETENTION_DAYS to archive."""
    hot = get_collection(Collections.AUDIT_LOGS)
    cold = get_collection("audit_logs_archive")

    cutoff = datetime.now(timezone.utc) - timedelta(days=RETENTION_DAYS)

    old_logs = list(
        hot.find({"created_at": {"$lt": cutoff}}).limit(ARCHIVE_BATCH_SIZE)
    )

    if not old_logs:
        log.info("Audit archiver: nothing to archive")
        return {"archived": 0}

    try:
        cold.insert_many(old_logs, ordered=False)
        ids = [d["_id"] for d in old_logs]
        hot.delete_many({"_id": {"$in": ids}})
        log.info("Audit archiver: archived %d logs", len(old_logs))
        return {"archived": len(old_logs)}
    except Exception as e:
        log.exception("Audit archive failed: %s", e)
        raise self.retry(exc=e)