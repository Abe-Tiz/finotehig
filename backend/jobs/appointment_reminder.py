"""Celery task — sends appointment reminders 24h and 1h before (FR-13)."""

from datetime import datetime, timezone, timedelta

from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)

DEFAULT_REMINDER_HOURS = 24


@celery.task(
    name="jobs.appointment_reminder.send_appointment_reminders",
    bind=True,
    max_retries=2,
)
def send_appointment_reminders(self) -> int:
    """Runs every 15 min via beat. Queues reminders for upcoming appointments."""
    from services.notification_service import enqueue as notify

    coll = get_collection(Collections.APPOINTMENTS)
    now = datetime.now(timezone.utc)
    sent = 0
    try:
        from models.setting import get_setting
        configured_hours = get_setting("notify_appointment_reminder_hours", DEFAULT_REMINDER_HOURS)
    except Exception:
        configured_hours = DEFAULT_REMINDER_HOURS
    if not isinstance(configured_hours, int) or isinstance(configured_hours, bool) or configured_hours <= 0:
        configured_hours = DEFAULT_REMINDER_HOURS
    # Keep the short one-hour reminder and let admins configure the earlier reminder.
    reminder_windows = sorted({configured_hours, 1}, reverse=True)

    for hours in reminder_windows:
        target_start = now + timedelta(hours=hours)
        target_end = target_start + timedelta(minutes=5)

        cursor = coll.find({
            "status": {"$in": ["pending", "confirmed"]},
            "scheduled_start": {"$gte": target_start, "$lt": target_end},
            "reminders_sent": {"$ne": hours},
        })

        for appt in cursor:
            try:
                for party in ("customer_id", "lawyer_id"):
                    notify(
                        recipient_id=appt[party],
                        template_code=f"appointment.reminder_{hours}h",
                        title=f"Appointment in {hours}h",
                        body=(
                            f"Reminder: appointment {appt['appointment_number']} "
                            f"at {appt['scheduled_start'].isoformat()}."
                        ),
                        payload={
                            "appointment_id": str(appt["_id"]),
                            "scheduled_start": appt["scheduled_start"].isoformat(),
                            "hours": hours,
                        },
                    )
                    sent += 1
                coll.update_one(
                    {"_id": appt["_id"]},
                    {"$addToSet": {"reminders_sent": hours}},
                )
            except Exception as e:
                log.exception(
                    "Reminder failed for appt %s: %s",
                    appt.get("appointment_number"), e,
                )

    log.info("Appointment reminders sent: %d", sent)
    return sent
