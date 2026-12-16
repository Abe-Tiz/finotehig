"""Assess case strength using evidence + law."""
from __future__ import annotations
from services.rag.gemini_client import chat_json

def assess(case_summary: str, doc_snippets: list[str], law_snippets: list[str]) -> dict:
    prompt_str = (
        f"Case summary:\n{case_summary[:3000]}\n\n"
        f"Relevant documents:\n" + "\n".join(f"- {d[:400]}" for d in doc_snippets[:10]) + "\n\n"
        f"Applicable law:\n" + "\n".join(f"- {l[:400]}" for l in law_snippets[:10]) + "\n\n"
        "Return a JSON object with keys:\n"
        "- strength_score: integer 0-100\n"
        "- key_factors: array of strings\n"
        "- weaknesses: array of strings\n"
        "- applicable_law: array of strings\n"
        "- recommended_actions: array of strings\n"
        "- confidence: float 0.0-1.0"
    )
    # Using chat_json
    parsed = chat_json(
        system="You are a case-viability analyst for Ethiopian law.",
        user=prompt_str
    )
    parsed.setdefault("strength_score", 50)
    parsed.setdefault("key_factors", [])
    parsed.setdefault("weaknesses", [])
    parsed.setdefault("applicable_law", [])
    parsed.setdefault("recommended_actions", [])
    parsed.setdefault("confidence", 0.3)
    return parsed