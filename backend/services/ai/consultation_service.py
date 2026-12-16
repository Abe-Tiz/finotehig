"""Summarize a consultation into structured outcomes."""
from __future__ import annotations
from services.rag.gemini_client import chat_json
from core.logger import get_logger

log = get_logger(__name__)

def summarize(consultation: dict, messages: list[dict], *, include_action_items: bool = True) -> dict:
    msg_text = "\n".join(
        f"- {m.get('sender_role', '?')}: {m.get('content', '')}"
        for m in messages[-30:]
    )
    prompt_str = (
        f"Consultation topic: {consultation.get('topic') or 'Consultation'}\n"
        f"Lawyer notes: {consultation.get('notes') or '(no notes)'}\n"
        f"Messages:\n{msg_text or '(no messages)'}\n\n"
        "Return a JSON object with keys:\n"
        "- summary: 3-5 sentence narrative\n"
        "- action_items: list of short action strings\n"
        "- next_meeting: suggested date/next step or null\n"
        "- client_facing_summary: a shorter version suitable to share with the client\n"
        "Do not invent facts. If something isn't in the notes, omit it."
    )
    # Using chat_json
    parsed = chat_json(
        system="You are a legal assistant summarizing a consultation.",
        user=prompt_str
    )
    if not include_action_items:
        parsed.pop("action_items", None)
    return parsed