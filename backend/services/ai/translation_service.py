"""Translate legal documents Amharic <-> English."""
from __future__ import annotations
from services.rag.gemini_client import chat
from core.logger import get_logger

log = get_logger(__name__)
_LANG_NAMES = {"en": "English", "am": "Amharic"}

def translate(text: str, *, target_lang: str, formality: str = "formal") -> str:
    src = _LANG_NAMES.get(target_lang, target_lang)
    prompt_str = (
        f"Translate the following legal text to {src}. "
        f"Keep legal terminology precise; use {formality} register. "
        f"Preserve paragraph breaks and numbered clauses.\n\n"
        f"---\n{text[:12000]}\n---"
    )
    # Using system and user arguments
    return chat(
        system="You are an expert legal translator.", 
        user=prompt_str
    ).strip()