"""
Case timeline extraction (FR-157) — via Gemini.
"""

from __future__ import annotations
from bson import ObjectId
from core.audit import write_audit
from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from models.ai_case_summary import upsert_summary
from services.rag.gemini_client import (
    CHAT_MODEL,
    GeminiUnavailableError,
    chat_json,
)

log = get_logger(__name__)

TIMELINE_SYSTEM = """You are a legal case analyst. Extract a structured timeline
and summary from the provided case material.

Return STRICT JSON only, matching this schema:
{
  "summary": "2-4 sentence summary of the case",
  "key_issues": ["issue 1", "issue 2"],
  "timeline_events": [
    {
      "date": "YYYY-MM-DD or 'unknown'",
      "event": "short description",
      "importance": "low|medium|high"
    }
  ],
  "next_steps": ["suggested next action 1"]
}
"""

def _fetch_party_details(user_id) -> dict:
    if not user_id:
        return {"id": None, "name": None, "email": None, "phone": None, "user_type": None}
    try:
        user = get_collection(Collections.USERS).find_one(
            {"_id": ObjectId(str(user_id))},
            {"full_name": 1, "display_name": 1, "email": 1, "phone": 1, "user_type": 1},
        )
        if not user:
            return {"id": str(user_id), "name": None, "email": None, "phone": None, "user_type": None}
        return {
            "id": str(user["_id"]),
            "name": user.get("display_name") or user.get("full_name") or None,
            "email": user.get("email"),
            "phone": user.get("phone"),
            "user_type": user.get("user_type"),
        }
    except Exception as e:
        log.warning("Failed to fetch user %s: %s", user_id, e)
        return {"id": str(user_id), "name": None, "email": None, "phone": None, "user_type": None}

def _safe_name(party: dict) -> str:
    name = (party.get("name") or "").strip()
    return name[:100] if name else "Unknown"

def _sanitize_text(text: str | None, *, max_len: int = 5000) -> str:
    import re
    if not text: return ""
    out = text
    out = re.sub(r"[\w\.\-]+@[\w\.\-]+\.\w+", "[email]", out)
    out = re.sub(r"\+?\d[\d\s\-\(\)]{7,}\d", "[phone]", out)
    out = re.sub(r"\b\d{8,}\b", "[number]", out)
    return out[:max_len]

def _fetch_case(case_id: str) -> dict | None:
    return get_collection(Collections.CASES).find_one({"_id": ObjectId(str(case_id))})

def _fetch_case_notes(case_id: str, limit: int = 50) -> list[dict]:
    return list(get_collection(Collections.CASE_NOTES).find({"case_id": ObjectId(str(case_id))}).sort("created_at", 1).limit(limit))

def _fetch_timeline_events(case_id: str, limit: int = 100) -> list[dict]:
    return list(get_collection(Collections.CASE_TIMELINE_EVENTS).find({"case_id": ObjectId(str(case_id))}).sort("occurred_at", 1).limit(limit))

def _fetch_documents_for_case(case_id: str) -> list[dict]:
    return list(get_collection(Collections.DOCUMENTS).find({"case_id": ObjectId(str(case_id)), "is_deleted": False}))

def _fetch_appointments_for_case(case_id: str) -> list[dict]:
    return list(get_collection(Collections.APPOINTMENTS).find({"case_id": ObjectId(str(case_id))}).sort("scheduled_start", 1))

def _fetch_transcripts_for_case(case_id: str) -> list[dict]:
    consultations = get_collection(Collections.CONSULTATIONS)
    consultation_ids = [c["_id"] for c in consultations.find({"case_id": ObjectId(str(case_id))}, {"_id": 1})]
    if not consultation_ids: return []
    return list(get_collection(Collections.CONSULTATION_TRANSCRIPTS).find({"consultation_id": {"$in": consultation_ids}}))

def _fetch_embedded_chunks_for_case(case_id: str, limit: int = 100) -> list[dict]:
    return list(get_collection(Collections.AI_EMBEDDINGS).find(
        {"$or": [
            {"source_type": "document", "metadata.case_id": str(case_id)},
            {"source_type": "case_note", "source_id": ObjectId(str(case_id))},
            {"source_type": "consultation_transcript"},
        ]},
        {"text": 1, "source_type": 1, "chunk_index": 1},
    ).sort("chunk_index", 1).limit(limit))

def _build_case_context(case: dict, *, max_chars: int = 15000) -> tuple[str, dict]:
    case_id = str(case["_id"])
    parts: list[str] = []
    stats = {"notes": 0, "timeline_events": 0, "documents": 0, "appointments": 0, "transcripts": 0, "chunks": 0}

    lawyer = _fetch_party_details(case.get("lawyer_id"))
    customer = _fetch_party_details(case.get("customer_id"))
    creator = _fetch_party_details(case.get("created_by"))

    header_lines = [
        f"CASE #{case.get('case_number', 'unknown')}",
        f"Title: {case.get('title', '(no title)')}",
        f"Status: {case.get('status', 'unknown')}",
        f"Priority: {case.get('priority', 'unknown')}",
        "",
        "PARTIES (names only):",
        f"  - Lawyer: {_safe_name(lawyer)}",
        f"  - Customer: {_safe_name(customer)}",
    ]

    if case.get("opened_at"): header_lines.append(f"Opened: {case['opened_at'].strftime('%Y-%m-%d')}")
    if case.get("closed_at"): header_lines.append(f"Closed: {case['closed_at'].strftime('%Y-%m-%d')}")
    if case.get("description"): header_lines.append(f"Description: {_sanitize_text(case['description'])}")
    if case.get("tags"): header_lines.append(f"Tags: {', '.join(case['tags'])}")

    parts.append("\n".join(header_lines))

    notes = _fetch_case_notes(case_id)
    stats["notes"] = len(notes)
    for n in notes:
        created = n.get("created_at")
        date_str = created.strftime("%Y-%m-%d") if created else "unknown"
        author_id = n.get("author_id")
        author_role = "Lawyer" if str(author_id) == str(case.get("lawyer_id")) else "Customer" if str(author_id) == str(case.get("customer_id")) else "Staff"
        content = _sanitize_text(n.get("content"))
        if content: parts.append(f"NOTE [{date_str}] by {author_role}: {content}")

    events = _fetch_timeline_events(case_id)
    stats["timeline_events"] = len(events)
    for e in events:
        occurred = e.get("occurred_at")
        date_str = occurred.strftime("%Y-%m-%d") if occurred else "unknown"
        desc = _sanitize_text(e.get("description") or e.get("event_type") or "event", max_len=500)
        parts.append(f"EVENT [{date_str}] ({e.get('event_type')}): {desc}")

    docs = _fetch_documents_for_case(case_id)
    stats["documents"] = len(docs)
    for d in docs:
        uploaded = d.get("created_at")
        date_str = uploaded.strftime("%Y-%m-%d") if uploaded else "unknown"
        parts.append(f"DOCUMENT [{date_str}]: {d.get('file_name', 'unnamed')}")

    appts = _fetch_appointments_for_case(case_id)
    stats["appointments"] = len(appts)
    for a in appts:
        start = a.get("scheduled_start")
        date_str = start.strftime("%Y-%m-%d %H:%M") if start else "unknown"
        parts.append(f"APPOINTMENT [{date_str}] ({a.get('appointment_type', '?')}): {a.get('status', 'unknown')}")

    transcripts = _fetch_transcripts_for_case(case_id)
    stats["transcripts"] = len(transcripts)
    for t in transcripts:
        content = _sanitize_text(t.get("content"), max_len=3000)
        if content: parts.append(f"TRANSCRIPT:\n{content}")

    chunks = _fetch_embedded_chunks_for_case(case_id)
    stats["chunks"] = len(chunks)
    for c in chunks:
        text = _sanitize_text(c.get("text"), max_len=2000)
        if text: parts.append(f"EXTRACTED TEXT: {text}")

    context = "\n\n---\n\n".join(parts)
    if len(context) > max_chars:
        context = context[:max_chars] + "\n\n[...truncated]"

    stats["_party_details"] = {"lawyer": lawyer, "customer": customer, "created_by": creator}
    return context, stats


def summarize_case(*, case_id: str, actor_id: str | None = None) -> dict:
    case_id_str = str(case_id)
    case = _fetch_case(case_id_str)
    if not case:
        return {"error": "not_found", "case_id": case_id_str}

    context, stats = _build_case_context(case)

    has_content = any([
        stats["notes"] > 0, stats["timeline_events"] > 0, stats["documents"] > 0,
        stats["appointments"] > 0, stats["transcripts"] > 0, stats["chunks"] > 0,
        bool(case.get("description")), bool(case.get("title")),
    ])
    
    if not has_content:
        return {
            "error": "no_content",
            "case_id": case_id_str,
            "message": "Case has no description, notes, documents, or timeline events yet.",
            "stats": {k: v for k, v in stats.items() if not k.startswith("_")},
        }

    try:
        parsed = chat_json(system=TIMELINE_SYSTEM, user=context, max_tokens=2048)
        ai_available = True
        fallback_used = False
    except GeminiUnavailableError as e:
        parsed = _build_fallback_summary(case, stats)
        ai_available = False
        fallback_used = True

    parsed.setdefault("summary", "")
    parsed.setdefault("key_issues", [])
    parsed.setdefault("timeline_events", [])
    parsed.setdefault("next_steps", [])
    parsed["timeline_events"] = _sort_timeline(parsed.get("timeline_events", []))

    party_details = stats.get("_party_details") or {}
    merged_parties = {
        "lawyer": {"name": (party_details.get("lawyer") or {}).get("name"), "id": (party_details.get("lawyer") or {}).get("id"), "email": (party_details.get("lawyer") or {}).get("email"), "phone": (party_details.get("lawyer") or {}).get("phone")},
        "customer": {"name": (party_details.get("customer") or {}).get("name"), "id": (party_details.get("customer") or {}).get("id"), "email": (party_details.get("customer") or {}).get("email"), "phone": (party_details.get("customer") or {}).get("phone")},
    }

    #  MATCHING THE NEW upsert_summary SIGNATURE
    result = upsert_summary(
        case_id=case_id_str,
        owner_id=actor_id or str(case.get("lawyer_id") or case.get("customer_id")),
        summary_data={
            "summary": parsed.get("summary", ""),
            "timeline_events": parsed.get("timeline_events", []),
            "model_version": f"gemini:{CHAT_MODEL}",
            "parties": merged_parties,
            "key_issues": parsed.get("key_issues", []),
            "next_steps": parsed.get("next_steps", []),
            "stats": {k: v for k, v in stats.items() if not k.startswith("_")},
            "ai_available": ai_available,
            "fallback_used": fallback_used,
            "pii_stripped": True,
            "llm_context_length": len(context),
        }
    )

    return {
        "case_id": case_id_str,
        "summary_id": str(result["_id"]),
        "events": len(parsed.get("timeline_events", [])),
        "key_issues": len(parsed.get("key_issues", [])),
        "stats": {k: v for k, v in stats.items() if not k.startswith("_")},
        "ai_available": ai_available,
        "fallback_used": fallback_used,
        "pii_stripped": True,
    }

def _build_fallback_summary(case: dict, stats: dict) -> dict:
    party_details = stats.get("_party_details") or {}
    summary_parts = [f"Case: {case.get('title', '(untitled)')}"]
    if case.get("description"): summary_parts.append(_sanitize_text(case["description"], max_len=500))
    if stats.get("notes"): summary_parts.append(f"{stats['notes']} note(s) recorded.")
    return {"summary": " ".join(summary_parts), "key_issues": [], "timeline_events": [], "next_steps": []}

def _sort_timeline(events: list[dict]) -> list[dict]:
    def key(e):
        d = (e.get("date") or "").strip()
        return (1, "") if not d or d.lower() == "unknown" else (0, d)
    try: return sorted(events, key=key)
    except Exception: return events