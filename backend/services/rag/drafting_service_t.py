"""AI drafting assistant (FR-155) — via Gemini."""

from __future__ import annotations

from core.logger import get_logger
from models.ai_draft import create_draft
from services.rag.gemini_client import CHAT_MODEL, chat

log = get_logger(__name__)

DRAFT_SYSTEMS = {
    "contract": (
        "You draft commercial contracts. Produce clear, clause-based drafts. "
        "Use placeholders like [PARTY_A] when names are not provided."
    ),
    "legal_opinion": (
        "You draft legal opinions. Structure: Issue → Facts → Analysis → "
        "Conclusion. Never invent statutes."
    ),
    "letter": (
        "You draft formal legal letters. Professional tone, dated, with clear ask."
    ),
}

DISCLAIMER_LINE = (
    "\n\n— AI-generated draft. Must be reviewed by a licensed lawyer "
    "before use or execution."
)


def generate_draft(
    *,
    user_id: str,
    draft_type: str,
    user_input: str,
    context: str | None = None,
) -> dict:
    system = DRAFT_SYSTEMS.get(draft_type)
    if not system:
        raise ValueError(f"Unknown draft_type: {draft_type}")

    prompt = user_input
    if context:
        prompt = f"REFERENCE CONTEXT:\n{context}\n\nUSER REQUEST:\n{user_input}"

    try:
        text = chat(system=system, user=prompt, max_tokens=3000, temperature=0.2)
    except Exception as e:
        log.exception("Gemini drafting failed: %s", e)
        text = "[AI unavailable — drafting temporarily disabled]"

    final = text.strip() + DISCLAIMER_LINE

    draft = create_draft(
        user_id=user_id,
        draft_type=draft_type,
        input_prompt=user_input,
        generated_content=final,
        model_version=f"gemini:{CHAT_MODEL}",
    )
    return {
        "draft_id": str(draft["_id"]),
        "draft_type": draft_type,
        "content": final,
        "status": "draft",
    }