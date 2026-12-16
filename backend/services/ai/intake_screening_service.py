"""Score inbound service requests on fit + urgency."""
from __future__ import annotations
from services.rag.gemini_client import chat_json

def screen(request_doc: dict, lawyer_specialties: list[str]) -> dict:
    prompt_str = (
        f"Lawyer specialties: {', '.join(lawyer_specialties) or 'general'}\n"
        f"Request title: {request_doc.get('title', '')}\n"
        f"Request requirements: {request_doc.get('requirements', '')}\n\n"
        "Analyze this client inquiry and return a JSON object with exactly these keys:\n"
        "- fit_score: integer 0-100 (How well this matches the lawyer's specialties)\n"
        "- urgency: 'low', 'medium', or 'high' (Based on deadlines, arrests, etc.)\n"
        "- suggested_action: 'accept', 'reject', or 'ask_more'\n"
        "- reason: 2-3 sentences explaining the score.\n"
        "- red_flags: Array of strings (e.g., 'Wrong jurisdiction', 'Conflict of interest', 'Unrealistic budget', 'Vague details'). Leave empty if none.\n\n"
        "Only return raw JSON."
    )
    return chat_json(
        system="You are an expert legal intake assistant for a law firm.",
        user=prompt_str
    )