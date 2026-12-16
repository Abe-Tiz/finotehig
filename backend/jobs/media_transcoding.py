"""Celery task — transcode media (audio/video) to standard formats (FR-140)."""

from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)


@celery.task(
    name="jobs.media_transcoding.transcode_media",
    bind=True,
    max_retries=1,
)
def transcode_media(self, media_id: str) -> dict:
    """
    Placeholder — replace with real transcoding (ffmpeg, Mux, Cloudinary).
    In production: pull original URL → transcode → upload variants → update media.
    """
    from models.media_content import find_media

    m = find_media(media_id)
    if not m:
        return {"error": "not_found"}

    log.info(
        "Media transcoding placeholder invoked for %s (type=%s)",
        media_id, m.get("content_type"),
    )
    return {
        "media_id": media_id,
        "status": "skipped",
        "reason": "transcoder_not_configured",
    }