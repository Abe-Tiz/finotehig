# backend/services/ai_draft_service.py
"""
AI drafting assistant (FR-155) — grounded and comprehensive.

Assembles a prompt from:
  - draft_type          (contract / legal_opinion / letter / demand_letter / ...)
  - user input          (free-text instruction)
  - optional case       (notes + timeline + basic fields)
  - optional documents  (extracted text chunks from AI embeddings)
  - options             (tone, length, language, jurisdiction)

Calls the RAG pipeline's Gemini client via `chat()`. Persists the draft with
source attribution and returns a serialized document.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId

from core.database import get_db
from core.collections import Collections
from core.logger import get_logger
from core.exceptions import NotFoundError, PermissionDeniedError, ValidationError

# Reuse the existing Gemini client + model constant
from services.rag.gemini_client import (
    CHAT_MODEL,
    chat,
    GeminiUnavailableError,
    GeminiQuotaError,
)

log = get_logger(__name__)


# ────────────────────────────────────────────────────────────────
# Templates — system prompt per draft type
# ────────────────────────────────────────────────────────────────

DRAFT_TEMPLATES = {
    "contract": (
        "You draft commercial contracts. Produce clear, clause-based drafts. "
        "Structure: parties, recitals, definitions, obligations, payment terms, "
        "termination, dispute resolution, governing law, signatures. "
        "Use placeholders like [PARTY_A] when names are not provided. "
        "Do not invent statutes, dates, or amounts."
    ),
    "legal_opinion": (
        "You draft legal opinions. Structure: Issue → Facts → Analysis → "
        "Conclusion. Never invent statutes. Cite Ethiopian law only when "
        "the facts support it."
    ),
    "letter": (
        "You draft formal legal letters. Professional tone, dated, with a clear "
        "ask. Use placeholders for missing facts."
    ),
    "demand_letter": (
        "Draft a formal demand letter. State the facts clearly, identify the "
        "legal basis for the demand, specify the relief sought, and set a "
        "reasonable deadline (e.g. 14 days) before further action."
    ),
    "memo": (
        "Draft an internal legal memorandum. Structure: To, From, Date, Re, "
        "Issue, Short Answer, Facts, Discussion, Conclusion. Be analytical "
        "and cite reasoning, not statutes you cannot verify."
    ),
    "pleading": (
        "Draft a formal court pleading. Include caption, parties, jurisdictional "
        "statement, factual allegations, legal claims, and prayer for relief. "
        "Follow Ethiopian civil procedure conventions."
    ),
    "nda": (
        "Draft a mutual non-disclosure agreement. Include definition of "
        "confidential information, permitted use, term, exclusions, remedies, "
        "governing law."
    ),
    "employment_agreement": (
        "Draft an employment agreement. Include position, duties, compensation, "
        "benefits, working hours, leave, confidentiality, non-compete (only if "
        "permitted by law), termination, and governing law."
    ),
    "service_agreement": (
        "Draft a services agreement. Include scope of services, deliverables, "
        "timeline, fees, payment terms, IP ownership, warranties, limitation of "
        "liability, termination, governing law."
    ),
    "lease": (
        "Draft a lease agreement. Include premises, term, rent, security deposit, "
        "use restrictions, maintenance, default, termination, governing law."
    ),
    "power_of_attorney": (
        "Draft a power of attorney. Include appointing party, attorney-in-fact, "
        "powers granted, duration, revocation terms, and a notarization clause."
    ),
    "settlement_agreement": (
        "Draft a settlement agreement. Include parties, recitals, settlement "
        "amount, releases, confidentiality, non-admission of liability, "
        "governing law."
    ),
    "custom": (
        "You are a senior Ethiopian lawyer. Draft the document described below. "
        "Follow formal legal drafting conventions. Use placeholders for facts "
        "not provided."
    ),
}


TONE_HINT = {
    "formal":     "Use formal, precise legal language.",
    "neutral":    "Use neutral, objective language.",
    "persuasive": "Use persuasive, advocacy-oriented language.",
    "plain":      "Use plain, accessible language while remaining legally sound.",
}

LENGTH_HINT = {
    "short":  "Keep it concise — under 500 words.",
    "medium": "Aim for a complete but focused document (500–1500 words).",
    "long":   "Produce a thorough, detailed document (1500+ words).",
}

DISCLAIMER_LINE = (
    "\n\n— AI-generated draft. Must be reviewed by a licensed lawyer "
    "before use or execution."
)


# ────────────────────────────────────────────────────────────────
# Public API
# ────────────────────────────────────────────────────────────────

def build_draft(actor_id: str, data: dict) -> dict:
    """
    Assemble a grounded prompt and generate a draft.

    `data` shape (validated by DraftCreateSchema):
        {
          draft_type:    str,
          input:         str,
          context:       str | None,
          case_id:       str | None,
          document_ids:  list[str],
          tone:          str,
          length:        str,
          language:      str,
          jurisdiction:  str,
        }
    """
    db = get_db()

    case_id = data.get("case_id")
    document_ids = data.get("document_ids") or []

    # ── 1. Case context ──────────────────────────────────────
    case_context = ""
    case_meta = None
    if case_id:
        case_doc = _load_authorized_case(actor_id, case_id)
        case_meta = {
            "id": str(case_doc["_id"]),
            "case_number": case_doc.get("case_number"),
            "title": case_doc.get("title"),
        }
        case_context = _render_case_context(db, case_doc)

    # ── 2. Reference documents ──────────────────────────────
    docs_context, doc_meta = _load_documents(db, actor_id, document_ids)

    # ── 3. System prompt (template + rules) ─────────────────
    template_block = DRAFT_TEMPLATES.get(
        data["draft_type"], DRAFT_TEMPLATES["custom"]
    )
    system_prompt = "\n".join([
        template_block,
        f"Jurisdiction: {data.get('jurisdiction') or 'Ethiopia'}.",
        TONE_HINT.get(data.get("tone", "formal"), ""),
        LENGTH_HINT.get(data.get("length", "medium"), ""),
        f"Output language: "
        f"{'Amharic' if data.get('language') == 'am' else 'English'}.",
        "",
        "=== OUTPUT REQUIREMENTS ===",
        "- Produce only the document text. No preamble, no meta commentary.",
        "- Use [PLACEHOLDERS] for information not provided.",
        "- Do not invent parties, dates, statutes, or amounts.",
    ]).strip()

    # ── 4. User prompt (instruction + grounding) ────────────
    user_parts = [
        "=== USER REQUEST ===",
        data["input"].strip(),
    ]
    if data.get("context"):
        user_parts += ["", "=== ADDITIONAL CONTEXT ===", data["context"].strip()]
    if case_context:
        user_parts += ["", "=== RELATED CASE ===", case_context]
    if docs_context:
        user_parts += ["", "=== REFERENCE DOCUMENTS ===", docs_context]

    user_prompt = "\n".join(user_parts).strip()

    # ── 5. Call Gemini (using the working chat() signature) ──
    model_version = f"gemini:{CHAT_MODEL}"
    try:
        text = chat(
            system=system_prompt,
            user=user_prompt,
            max_tokens=4096,
            temperature=0.2,
        )
        content = (text or "").strip()
        ai_available = bool(content)
    except (GeminiUnavailableError, GeminiQuotaError) as e:
        log.warning("Gemini draft unavailable: %s", e)
        content = "[AI unavailable — drafting temporarily disabled]"
        ai_available = False
    except Exception as e:
        log.exception("Gemini drafting failed: %s", e)
        content = "[AI unavailable — drafting temporarily disabled]"
        ai_available = False

    # Append disclaimer only when we actually produced content
    if ai_available and content:
        final_content = content + DISCLAIMER_LINE
    else:
        final_content = content

    # ── 6. Persist ──────────────────────────────────────────
    title = _derive_title(data["draft_type"], data["input"], case_meta)
    now = datetime.now(timezone.utc)

    doc = {
        "lawyer_id": str(actor_id),
        "draft_type": data["draft_type"],
        "title": title,
        "input": data["input"],
        "context": data.get("context"),
        "content": final_content,
        "status": "draft",
        "ai_available": ai_available,
        "model": model_version,
        "human_verified": False,
        "sources": {
            "case": case_meta,
            "documents": doc_meta,
        },
        "options": {
            "tone": data.get("tone"),
            "length": data.get("length"),
            "language": data.get("language"),
            "jurisdiction": data.get("jurisdiction"),
        },
        "created_at": now,
        "updated_at": now,
    }

    res = db[Collections.AI_DRAFTS].insert_one(doc)
    doc["_id"] = res.inserted_id

    # ── 7. Audit ────────────────────────────────────────────
    try:
        from core.audit import write_audit
        write_audit(
            module="ai",
            action="draft_created",
            entity_type="ai_draft",
            entity_id=doc["_id"],
            after_state={
                "draft_type": data["draft_type"],
                "case_id": case_id,
                "document_count": len(document_ids),
                "ai_available": ai_available,
            },
            actor_id=ObjectId(str(actor_id)),
        )
    except Exception:
        pass

    return _serialize(doc)


# ────────────────────────────────────────────────────────────────
# Helpers
# ────────────────────────────────────────────────────────────────

def _load_authorized_case(actor_id: str, case_id: str) -> dict:
    db = get_db()
    try:
        oid = ObjectId(str(case_id))
    except Exception:
        raise ValidationError("Invalid case id.")

    case = db[Collections.CASES].find_one({"_id": oid, "deleted_at": None})
    if not case:
        raise NotFoundError("Case not found.")

    if str(case.get("lawyer_id")) != str(actor_id) \
       and str(case.get("customer_id")) != str(actor_id):
        raise PermissionDeniedError("You do not have access to this case.")

    return case


def _render_case_context(db, case: dict) -> str:
    cid = case["_id"]
    lines = [
        f"Case number: {case.get('case_number', '—')}",
        f"Title: {case.get('title', '—')}",
        f"Status: {case.get('status', '—')}",
        f"Priority: {case.get('priority', '—')}",
        f"Description: {(case.get('description') or '').strip()[:600]}",
    ]

    notes = list(
        db[Collections.CASE_NOTES]
        .find({"case_id": cid})
        .sort("created_at", -1)
        .limit(5)
    )
    if notes:
        lines += ["", "Recent notes:"]
        for n in notes:
            txt = (n.get("content") or "").strip()
            if txt:
                lines.append(f"  - {txt[:300]}")

    events = list(
        db[Collections.CASE_TIMELINE_EVENTS]
        .find({"case_id": cid})
        .sort("at", -1)
        .limit(8)
    )
    if events:
        lines += ["", "Timeline:"]
        for ev in events:
            lines.append(f"  - {ev.get('action', '')}: {str(ev.get('at', ''))[:10]}")

    return "\n".join(lines)


def _load_documents(
    db, actor_id: str, document_ids: list[str]
) -> tuple[str, list[dict]]:
    if not document_ids:
        return "", []

    try:
        oids = [ObjectId(str(i)) for i in document_ids]
    except Exception:
        raise ValidationError("Invalid document id in list.")

    docs = list(db[Collections.DOCUMENTS].find({
        "_id": {"$in": oids},
        "deleted_at": None,
        "owner_id": ObjectId(str(actor_id)),
    }))

    if not docs:
        return "", []

    blocks = []
    meta = []
    for d in docs:
        chunks_cursor = (
            db[Collections.AI_EMBEDDINGS]
            .find(
                {"source_type": "document", "source_id": d["_id"]},
                {"text": 1, "chunk_index": 1},
            )
            .sort("chunk_index", 1)
            .limit(20)
        )

        chunk_texts = [c.get("text", "") for c in chunks_cursor if c.get("text")]
        if not chunk_texts:
            blocks.append(
                f"Document: {d.get('file_name', '—')} (no extracted text)"
            )
            meta.append({"id": str(d["_id"]), "name": d.get("file_name")})
            continue

        body = "\n".join(chunk_texts)
        blocks.append(
            f"Document: {d.get('file_name', '—')}\n---\n{body[:3000]}\n---"
        )
        meta.append({"id": str(d["_id"]), "name": d.get("file_name")})

    return "\n\n".join(blocks), meta


def _derive_title(
    draft_type: str, user_input: str, case_meta: dict | None
) -> str:
    label = draft_type.replace("_", " ").title()
    if case_meta:
        return f"{label} — {case_meta.get('title') or case_meta.get('case_number')}"
    short = (user_input or "").strip().split("\n")[0][:60]
    return f"{label}: {short}" if short else label


def _serialize(doc: dict) -> dict:
    out = {**doc}
    out["_id"] = str(out["_id"])
    return out