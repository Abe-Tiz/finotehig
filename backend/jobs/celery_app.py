"""
Celery application — broker, backend, beat schedule, worker bootstrap.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

_BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

try:
    from dotenv import load_dotenv
    load_dotenv(_BACKEND_ROOT / ".env")
except ImportError:
    pass

import importlib
from celery import Celery
from celery.signals import worker_process_init
from config import get_config
from core.logger import get_logger

log = get_logger(__name__)
cfg = get_config()

# ==================================================================
# Celery instance
# ==================================================================
celery = Celery(
    "catchy",
    broker=cfg.CELERY_BROKER_URL,
    backend=cfg.CELERY_RESULT_BACKEND,
    include=[
        "jobs.scheduled_toggle",
        "jobs.appointment_reminder",
        "jobs.notification_dispatcher",
        "jobs.wallet_reconciliation",
        "jobs.payment_status_poller",
        "jobs.document_analysis",
        "jobs.transcript_analysis",
        "jobs.loyalty_tier_recalc",
        "jobs.loyalty_sync_job",      # ★ NEW
        "jobs.rating_aggregation",
        "jobs.audit_archiver",
        "jobs.media_transcoding",
        "jobs.event_status_updater",
    ],
)

# ==================================================================
# Global configuration
# ==================================================================
celery.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=600,
    task_soft_time_limit=540,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    task_remote_tracebacks=True,
    worker_prefetch_multiplier=1,
    worker_max_tasks_per_child=200,
    worker_send_task_events=True,
    worker_hijack_root_logger=False,
    result_expires=86400,
    result_extended=True,
    broker_connection_retry_on_startup=True,
    broker_connection_max_retries=10,
    broker_pool_limit=10,
    broker_transport_options={"visibility_timeout": 3600},
    task_routes={
        "jobs.notification_dispatcher.*": {"queue": "notifications"},
        "jobs.wallet_reconciliation.*": {"queue": "finance"},
        "jobs.payment_status_poller.*": {"queue": "finance"},
        "jobs.document_analysis.*": {"queue": "ai"},
        "jobs.transcript_analysis.*": {"queue": "ai"},
        "jobs.media_transcoding.*": {"queue": "media"},
        #  Removed the "background" queue route. 
        # It will now default to the "celery" queue, which your script listens to.
    },
    task_default_retry_delay=60,
    task_default_max_retries=3,
)

# ==================================================================
# Beat schedule (periodic tasks)
# ==================================================================
_BEAT_SCHEDULE = {
    "apply-scheduled-toggles": {
        "task": "jobs.scheduled_toggle.apply_scheduled_toggles",
        "schedule": 60.0,
    },
    "send-appointment-reminders": {
        "task": "jobs.appointment_reminder.send_appointment_reminders",
        "schedule": 900.0,
    },
    "deliver-queued-notifications": {
        "task": "jobs.notification_dispatcher.deliver_queued",
        "schedule": 30.0,
    },
    "reconcile-wallets-hourly": {
        "task": "jobs.wallet_reconciliation.reconcile_wallets_job",
        "schedule": 3600.0,
    },
    "poll-pending-payments": {
        "task": "jobs.payment_status_poller.poll_pending_payments",
        "schedule": 300.0,
    },
    
    # ★ Runs every 60 seconds to scan the DB for newly completed activities
    "sync-loyalty-points-every-minute": {
        "task": "jobs.loyalty_sync_job.sync_all",
        "schedule": 60.0,
    },

     "update-events-status-every-minute": {
            "task": "jobs.event_status_updater.complete_expired_events",
            "schedule": 60.0,
        },

    
    # ★ Runs daily to recalculate the actual Tier Score based on the new points
    "recompute-loyalty-tiers-daily": {
        "task": "jobs.loyalty_tier_recalc.recompute_all",
        "schedule": 86400.0,
    },
    
    "refresh-rating-aggregates-hourly": {
        "task": "jobs.rating_aggregation.refresh_all",
        "schedule": 3600.0,
    },
    "archive-audit-logs-weekly": {
        "task": "jobs.audit_archiver.archive_old_logs",
        "schedule": 3600.0,
    },
}

# cPanel cron invokes these tasks directly. Do not also publish the Beat
# schedule in that mode, which would duplicate executions if Beat is started.
_CPANEL_CRON_MODE = os.getenv("CPANEL_CRON_MODE", "").strip().lower() in {
    "1", "true", "yes", "on"
}
celery.conf.beat_schedule = {} if _CPANEL_CRON_MODE else _BEAT_SCHEDULE

# ==================================================================
# FORCE-IMPORT TASK MODULES
# ==================================================================
_TASK_MODULES = [
    "jobs.scheduled_toggle",
    "jobs.appointment_reminder",
    "jobs.notification_dispatcher",
    "jobs.wallet_reconciliation",
    "jobs.payment_status_poller",
    "jobs.document_analysis",
    "jobs.transcript_analysis",
    "jobs.loyalty_tier_recalc",
    "jobs.loyalty_sync_job",      # ★ NEW
    "jobs.rating_aggregation",
    "jobs.audit_archiver",
    "jobs.media_transcoding",
    "jobs.event_status_updater",
]

def _register_tasks() -> None:
    for mod in _TASK_MODULES:
        try:
            importlib.import_module(mod)
        except Exception as e:
            log.error("Failed to import task module %s: %s", mod, e)

_register_tasks()

# ==================================================================
# WORKER BOOTSTRAP
# ==================================================================
@worker_process_init.connect
def _bootstrap_worker(**_kwargs):
    try:
        from jobs._bootstrap import ensure_initialized
        ensure_initialized()
        log.info("[worker]  Bootstrap complete")
    except Exception as e:
        log.exception("[worker]  Bootstrap failed: %s", e)
        raise

@celery.task(name="jobs.celery_app.health_check")
def health_check() -> dict:
    return {"ok": True, "app": "catchy", "worker": "alive"}
