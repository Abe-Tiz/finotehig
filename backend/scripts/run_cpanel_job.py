"""Run one periodic Celery task directly from a cPanel cron entry.

Usage: python scripts/run_cpanel_job.py <job-name>
"""

from __future__ import annotations

import fcntl
import os
import re
import sys
import tempfile
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

JOBS = {
    "scheduled-toggle": "jobs.scheduled_toggle.apply_scheduled_toggles",
    "appointment-reminders": "jobs.appointment_reminder.send_appointment_reminders",
    "notifications": "jobs.notification_dispatcher.deliver_queued",
    "wallet-reconciliation": "jobs.wallet_reconciliation.reconcile_wallets_job",
    "payment-poller": "jobs.payment_status_poller.poll_pending_payments",
    "loyalty-sync": "jobs.loyalty_sync_job.sync_all",
    "event-status": "jobs.event_status_updater.complete_expired_events",
    "loyalty-tiers": "jobs.loyalty_tier_recalc.recompute_all",
    "rating-aggregates": "jobs.rating_aggregation.refresh_all",
    "audit-archive": "jobs.audit_archiver.archive_old_logs",
}


def main() -> int:
    if len(sys.argv) != 2 or sys.argv[1] not in JOBS:
        print("Usage: run_cpanel_job.py " + "|".join(JOBS), file=sys.stderr)
        return 2

    job_name = sys.argv[1]
    # Cron shells do not necessarily inherit environment variables configured
    # for the Passenger application in cPanel.
    os.environ["CPANEL_CRON_MODE"] = "1"
    lock_name = re.sub(r"[^a-zA-Z0-9_-]", "_", job_name)
    lock_path = Path(tempfile.gettempdir()) / f"catchy-{os.getuid()}-{lock_name}.lock"
    with lock_path.open("w") as lock_file:
        try:
            fcntl.flock(lock_file, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print(f"Skipping {job_name}: prior run is still active.")
            return 0

        from flask import Flask
        from config import get_config
        from core.database import MongoDB
        from core.feature_flags import init_feature_flags
        from core.logger import configure_logging, get_logger
        from jobs import celery_app  # noqa: F401 — registers all task modules

        cfg = get_config("production")
        configure_logging(cfg.LOG_LEVEL, cfg.LOG_FORMAT)
        MongoDB.init(
            uri=cfg.MONGO_URI,
            db_name=cfg.MONGO_DB_NAME,
            max_pool_size=cfg.MONGO_MAX_POOL_SIZE,
        )
        init_feature_flags(cfg.REDIS_URL, cfg.PAYMENT_TOGGLE_DEFAULT)

        app = Flask(__name__)
        app.config.from_object(cfg)
        logger = get_logger("cpanel_cron")
        task = celery_app.celery.tasks[JOBS[job_name]]
        try:
            with app.app_context():
                result = task.run()
            logger.info("cPanel cron job completed: %s result=%s", job_name, result)
            return 0
        except Exception:
            logger.exception("cPanel cron job failed: %s", job_name)
            return 1


if __name__ == "__main__":
    raise SystemExit(main())
