"""Predict case timeline from historical patterns."""
from __future__ import annotations
from datetime import datetime
from core.collections import Collections
from core.database import get_collection
from services.rag.gemini_client import chat_json

def predict(case: dict, *, confidence_threshold: float = 0.55) -> dict:
    db = get_collection(Collections.CASES)
    case_type = case.get("case_type") or case.get("category") or "general"

    closed = list(db.find({
        "case_type": case_type, "status": "closed",
        "closed_at": {"$exists": True}, "created_at": {"$exists": True},
    }, {"created_at": 1, "closed_at": 1}).limit(200))

    durations = [(c["closed_at"] - c["created_at"]).days for c in closed if c.get("closed_at") and c.get("created_at")]
    avg = sum(durations) // len(durations) if durations else 180

    opened_at = case.get("created_at") or datetime.utcnow()
    days_open = (datetime.utcnow() - opened_at).days
    doc_count = get_collection(Collections.DOCUMENTS).count_documents({"case_id": case["_id"]})

    prompt_str = (
        f"Case type: {case_type}\n"
        f"Stage: {case.get('status') or 'open'}\n"
        f"Docs count: {doc_count}\n"
        f"Days since filing: {days_open}\n"
        f"Historical avg duration: {avg} days (sample size: {len(durations)})\n\n"
        "Return a JSON object with keys:\n"
        "- estimated_days_remaining: integer\n"
        "- confidence: float 0.0-1.0\n"
        "- reasoning: 2-3 sentences\n"
        "- risk_factors: array of strings"
    )
    # Using chat_json
    parsed = chat_json(
        system="You are a case-timeline analyst for Ethiopian courts.",
        user=prompt_str
    )
    
    # Ensure safe defaults if Gemini omits fields
    parsed.setdefault("estimated_days_remaining", avg)
    parsed.setdefault("confidence", 0.3)
    parsed.setdefault("reasoning", "Insufficient data for a detailed estimate.")
    parsed.setdefault("risk_factors", [])

    parsed["low_confidence"] = parsed.get("confidence", 0) < confidence_threshold
    parsed["historical_sample"] = len(durations)
    return parsed