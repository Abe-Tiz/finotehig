"""Celery task — refresh cached rating aggregates for lawyers (FR-119, FR-120)."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)

BATCH_LIMIT = 500


@celery.task(
    name="jobs.rating_aggregation.refresh_all",
    bind=True,
    max_retries=2,
)
def refresh_all(self) -> dict:
    """Runs hourly via beat. Refreshes cached rating_avg/rating_count."""
    from models.rating import aggregate_for_ratee

    lawyers = get_collection(Collections.LAWYER_PROFILES)
    refreshed = 0
    scanned = 0

    for lp in lawyers.find({}).limit(BATCH_LIMIT):
        scanned += 1
        try:
            stats = aggregate_for_ratee(lp["user_id"])
            current_avg = float(lp.get("rating_avg") or 0)
            current_count = int(lp.get("rating_count") or 0)
            new_avg = float(stats["avg_overall"])
            new_count = int(stats["count"])

            if abs(current_avg - new_avg) > 0.001 or current_count != new_count:
                lawyers.update_one(
                    {"_id": lp["_id"]},
                    {"$set": {
                        "rating_avg": new_avg,
                        "rating_count": new_count,
                    }},
                )
                refreshed += 1
        except Exception as e:
            log.exception("Rating refresh failed for %s: %s", lp.get("user_id"), e)

    result = {"scanned": scanned, "refreshed": refreshed}
    log.info("Rating aggregation: %s", result)
    return result


@celery.task(name="jobs.rating_aggregation.refresh_single_lawyer")
def refresh_single_lawyer(lawyer_id: str) -> dict:
    """Recompute aggregates for one lawyer."""
    from models.rating import aggregate_for_ratee
    from models.lawyer_profile import lawyers_col

    stats = aggregate_for_ratee(lawyer_id)
    lawyers_col().update_one(
        {"user_id": ObjectId(str(lawyer_id))},
        {"$set": {
            "rating_avg": stats["avg_overall"],
            "rating_count": stats["count"],
        }},
    )
    return {"lawyer_id": lawyer_id, "stats": stats}