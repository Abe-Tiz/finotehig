"""Automated document analysis (FR-154) — via Gemini."""

from __future__ import annotations

from core.logger import get_logger
from models.ai_document_analysis import upsert_analysis
from services.rag.gemini_client import CHAT_MODEL, GeminiUnavailableError, chat_json
from services.rag.ingestion_service import ingest_document

log = get_logger(__name__)

ANALYSIS_SYSTEM = """You are a legal document analyzer. Extract structured information.
Return STRICT JSON only:
{
  "summary": "concise 2-3 sentence summary",
  "key_clauses": [{"clause": "name", "text": "short quote", "risk_level": "low|medium|high"}],
  "obligations": ["party A shall...", "party B shall..."],
  "risk_factors": ["risk 1", "risk 2"],
  "deadlines": [{"date": "YYYY-MM-DD or unknown", "description": "..."}],
  "named_entities": [{"type": "person|company|date|amount", "value": "..."}]
}
If unknown, use empty arrays. Never invent facts."""


def analyze_document(document: dict) -> dict:
    ingestion = ingest_document(document)
    if ingestion.get("chunks", 0) == 0:
        return {"document_id": str(document["_id"]), "error": "ingestion_failed"}

    from models.ai_embedding import embeddings_col
    chunks = list(
        embeddings_col()
        .find(
            {"source_type": "document", "source_id": document["_id"]},
            {"text": 1, "chunk_index": 1},
        )
        .sort("chunk_index", 1)
    )
    full_text = "\n\n".join(c["text"] for c in chunks)[:15000]

    try:
        parsed = chat_json(system=ANALYSIS_SYSTEM, user=full_text, max_tokens=2048)
        ai_available = True
    except GeminiUnavailableError as e:
        log.warning("Gemini unavailable — returning degraded analysis: %s", e)
        parsed = {
            "summary": (
                "[AI temporarily unavailable due to high demand. "
                "The document was successfully chunked and indexed "
                f"({ingestion.get('chunks', 0)} chunks), but the LLM analysis "
                "could not complete. Please retry in a few minutes.]"
            ),
            "key_clauses": [],
            "obligations": [],
            "risk_factors": [],
            "deadlines": [],
            "named_entities": [],
        }
        ai_available = False

    # Ensure required keys exist
    parsed.setdefault("summary", "")
    parsed.setdefault("key_clauses", [])
    parsed.setdefault("obligations", [])
    parsed.setdefault("risk_factors", [])
    parsed.setdefault("deadlines", [])
    parsed.setdefault("named_entities", [])

    analysis = upsert_analysis(
        document_id=document["_id"],
        payload={
            "summary": parsed.get("summary", ""),
            "key_clauses": parsed.get("key_clauses", []),
            "obligations": parsed.get("obligations", []),
            "risk_factors": parsed.get("risk_factors", []),
            "deadlines": parsed.get("deadlines", []),
            "named_entities": parsed.get("named_entities", []),
            "model_version": f"gemini:{CHAT_MODEL}",
            "chunk_count": ingestion.get("chunks", 0),
            "ai_available": ai_available,   # ⭐ new flag
        },
    )

    return {
        "document_id": str(document["_id"]),
        "analysis_id": str(analysis["_id"]),
        "chunks": ingestion.get("chunks", 0),
        "summary": (parsed.get("summary", "") or "")[:200],
        "ai_available": ai_available,       
    }