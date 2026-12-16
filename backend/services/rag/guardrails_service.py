"""Guardrails — SRS FR-158."""

from __future__ import annotations

import re

from core.logger import get_logger

log = get_logger(__name__)

BLOCKLIST = [
    r"\byou (should|must) (sue|file|sue for)\b",
    r"\bthis is (definitely|certainly) legal\b",
    r"\bguaranteed? to win\b",
    r"\bI am your lawyer\b",
]

FORBIDDEN_CITATION_PATTERN = re.compile(r"(?:Article|Section|§)\s*\d+[\w\.\-]*")


def apply_guardrails(answer: str, citations: list[dict]) -> dict:
    triggers: list[str] = []
    lower = answer.lower()
    for pat in BLOCKLIST:
        if re.search(pat, lower):
            triggers.append(f"blocklist:{pat}")
            log.warning("Guardrail blocklist matched: %s", pat)

    if not citations and FORBIDDEN_CITATION_PATTERN.search(answer):
        triggers.append("unsourced_citation")

    return {
        "triggers": triggers,
        "requires_human_verification": len(triggers) > 0,
    }