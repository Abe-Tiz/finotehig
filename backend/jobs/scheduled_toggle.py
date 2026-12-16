"""Celery task — applies scheduled payment toggle changes (FR-89)."""

from datetime import datetime, timezone

from core.collections import Collections
from core.database import get_collection
from core.feature_flags import VALID_SCOPES, set_toggle
from core.logger import get_logger
from jobs.celery_app import celery
from core.feature_flags import is_payments_enabled

log = get_logger(__name__)


@celery.task(
    name="jobs.scheduled_toggle.apply_scheduled_toggles",
    bind=True,
    max_retries=3,
    default_retry_delay=60,
)
def apply_scheduled_toggles(self) -> int:
    """Runs every 60s via beat. Applies scheduled toggle changes that are due."""
    coll = get_collection(Collections.SETTINGS)
    now = datetime.now(timezone.utc)
    applied = 0

    cursor = coll.find({
        "key": {"$regex": "^payment_toggle:scheduled:"},
        "scheduled_for": {"$lte": now},
    })

    for doc in cursor:
        try:
            scope = doc["key"].rsplit(":", 1)[-1]
            if scope not in VALID_SCOPES:
                log.warning("Invalid scheduled scope: %s", scope)
                coll.delete_one({"_id": doc["_id"]})
                continue
            # Grab previous value before changing
            previous = is_payments_enabled(scope)
            set_toggle(
                scope=scope,
                enabled=bool(doc["value"]),
                changed_by=str(doc["changed_by"]),
                reason=f"Scheduled apply: {doc.get('reason', '')}",
            )
        # ⭐ NEW — broadcast after scheduled toggle applies
            try:
                from realtime_ws.toggle_ws import broadcast_toggle_change
                broadcast_toggle_change(
                    scope=scope,
                    enabled=bool(doc["value"]),
                    reason=f"Scheduled apply: {doc.get('reason', '')}",
                    changed_by=str(doc["changed_by"]),
                    previous_value=previous,
                )
            except Exception as ws_e:
                log.warning("Broadcast failed for scheduled toggle: %s", ws_e)

            coll.delete_one({"_id": doc["_id"]})
            applied += 1

        except Exception as e:
            log.exception("Failed scheduled toggle %s: %s", doc.get("key"), e)
        
            coll.delete_one({"_id": doc["_id"]})
            applied += 1
            log.info(
                "Scheduled toggle applied: scope=%s enabled=%s",
                scope, doc["value"],
            )
        except Exception as e:
            log.exception("Failed scheduled toggle %s: %s", doc.get("key"), e)

    return applied