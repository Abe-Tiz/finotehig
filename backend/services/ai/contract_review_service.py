"""Clause-level contract review."""
from __future__ import annotations
from services.rag.gemini_client import chat_json
from core.logger import get_logger

log = get_logger(__name__)

def review(text: str, *, allow_redline: bool = True) -> dict:
    prompt_str = (
        f"Contract text:\n{text[:14000]}\n\n"
        "Return a JSON object with keys:\n"
        "- risks: array of objects with keys 'clause', 'severity' (low|medium|high), 'explanation'\n"
        "- missing_clauses: array of strings\n"
        "- redlines: array of objects with keys 'original', 'suggested'\n"
        "- summary: 3-sentence plain-language summary"
    )
    # Using chat_json
    parsed = chat_json(
        system="You are a contract review assistant.",
        user=prompt_str
    )
    if not allow_redline:
        parsed.pop("redlines", None)
    return parsed