"""Celery task — analyze document for RAG indexing + summary (FR-154)."""

from core.logger import get_logger
from jobs.celery_app import celery

log = get_logger(__name__)


@celery.task(
    name="jobs.document_analysis.analyze_document_task",
    bind=True,
    max_retries=2,
)
def analyze_document_task(self, document_id: str) -> dict:
    """Extract text, chunk, embed, and generate structured analysis."""
    from models.document import find_document
    from services.rag.document_analysis_service import analyze_document

    doc = find_document(document_id)
    if not doc:
        log.warning("Document %s not found", document_id)
        return {"error": "not_found"}

    try:
        result = analyze_document(doc)
        log.info(
            "Document %s analyzed: %s chunks",
            document_id, result.get("chunks", 0),
        )
        return result
    except Exception as e:
        log.exception("Analysis failed for %s: %s", document_id, e)
        raise self.retry(exc=e)


@celery.task(name="jobs.document_analysis.reingest_document")
def reingest_document(document_id: str) -> dict:
    """Force re-ingestion (wipe old chunks + re-embed)."""
    from models.document import find_document
    from services.rag.ingestion_service import ingest_document

    doc = find_document(document_id)
    if not doc:
        return {"error": "not_found"}
    return ingest_document(doc)