"""Celery task — ingest and summarize consultation transcripts (FR-157)."""

from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)


@celery.task(
    name="jobs.transcript_analysis.analyze_transcript_task",
    bind=True,
    max_retries=2,
)
def analyze_transcript_task(self, consultation_id: str) -> dict:
    """Ingest transcript text into the RAG index."""
    from models.consultation_transcript import find_transcript
    from services.rag.ingestion_service import ingest_text

    t = find_transcript(consultation_id)
    if not t:
        log.warning("Transcript not found for consultation %s", consultation_id)
        return {"error": "not_found"}

    from core.platform_config import boolean as platform_bool
    if platform_bool("consultation_transcript_requires_consent", True) and not t.get("consent_given"):
        log.info("Transcript analysis skipped without consent for consultation %s", consultation_id)
        return {"status": "skipped", "reason": "consent_required"}

    try:
        result = ingest_text(
            owner_id=str(t["consultation_id"]),
            source_type="consultation_transcript",
            source_id=t["consultation_id"],
            text=t["content"],
            metadata={"language": t["language"]},
        )
        log.info(
            "Transcript %s ingested: %s chunks",
            consultation_id, result.get("chunks", 0),
        )
        return result
    except Exception as e:
        log.exception("Transcript analysis failed: %s", e)
        raise self.retry(exc=e)


@celery.task(name="jobs.transcript_analysis.summarize_case_timeline")
def summarize_case_timeline(case_id: str) -> dict:
    """Extract a chronological timeline from all case content (FR-157)."""
    from services.rag.timeline_service import summarize_case
    return summarize_case(case_id=case_id)
