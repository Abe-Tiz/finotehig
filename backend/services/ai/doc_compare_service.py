"""Compare two document versions."""
from __future__ import annotations
import difflib
from services.rag.gemini_client import chat

def compare(text_a: str, text_b: str, *, granularity: str = "clause") -> dict:
    a_lines = text_a.splitlines()
    b_lines = text_b.splitlines()
    diff = list(difflib.unified_diff(a_lines, b_lines, lineterm="", n=1))
    
    summary_prompt = (
        "Summarize these contract differences in 2-3 sentences, "
        "highlighting risk-relevant changes.\n\n" + "\n".join(diff[:400])
    )
    try:
        # Using system and user arguments
        summary = chat(
            system="You are a legal assistant comparing contract versions.",
            user=summary_prompt
        ).strip()
    except Exception:
        summary = "Diff generated; LLM summary unavailable."
        
    return {
        "granularity": granularity,
        "changes": diff[:200],
        "summary": summary,
        "stats": {
            "added":   sum(1 for d in diff if d.startswith("+")),
            "removed": sum(1 for d in diff if d.startswith("-")),
        },
    }