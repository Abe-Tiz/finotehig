# jobs/event_status_updater.py
from datetime import datetime, timezone
from core.database import get_db
from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)

@celery.task(name="jobs.event_status_updater.complete_expired_events")
def complete_expired_events():
    """
    Finds all published events where the end date has passed
    and changes their status to 'completed'.
    """
    try:
        db = get_db()
        now = datetime.now(timezone.utc)
        
        # Find all published events that have ended
        result = db.events.update_many(
            {
                "status": "published",
                "end_at": {"$lt": now}
            },
            {
                "$set": {"status": "completed", "updated_at": now}
            }
        )
        
        if result.modified_count > 0:
            log.info(f" Automatically marked {result.modified_count} expired events as 'completed'.")
            
        return {"updated": result.modified_count}
    except Exception as e:
        log.error(f" Failed to complete expired events: {e}")
        return {"error": str(e)}