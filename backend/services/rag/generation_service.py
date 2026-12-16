"""Generation: grounded answer with citations via Gemini."""

from __future__ import annotations

import time

from core.logger import get_logger
from models.ai_query_log import log_query
from services.rag.gemini_client import CHAT_MODEL, chat

log = get_logger(__name__)

DISCLAIMER = (
    "\n\n⚠️ LEGAL DISCLAIMER: This is AI-generated content for informational "
    "purposes only. It does not constitute legal advice. All AI outputs must "
    "be reviewed and verified by a licensed lawyer before reliance."
)

SYSTEM_PROMPT = """You are a legal research assistant for Catchy Finote-hig.
You help lawyers and citizens understand legal documents.

STRICT RULES:
1. ONLY use the information in the provided CONTEXT to answer.
2. If the context does not contain the answer, say: "I don't have enough information in the provided documents to answer that."
3. NEVER invent laws, clauses, citations, or facts.
4. Always cite sources using [N] notation matching the numbered context blocks.
5. Do NOT provide legal advice — provide information and analysis only.
6. Always remind the user that a licensed lawyer must verify this.

FORMAT:
- Concise answer first.
- Bullet points for lists.
- Every factual claim must have a [N] citation."""


def generate(
    *,
    user_id: str | None,
    question: str,
    context: str,
    chunks: list[dict],
    model: str | None = None,
) -> dict:
    started = time.time()

    user_prompt = (
        f"CONTEXT:\n{context}\n\n"
        f"QUESTION:\n{question}\n\n"
        f"Answer using ONLY the context above. Cite sources as [N]."
    )

    try:
        raw = chat(system=SYSTEM_PROMPT, user=user_prompt, model=model)
    except Exception as e:
        log.exception("Gemini chat failed: %s", e)
        raw = (
            "[AI unavailable] Retrieved context below. "
            "Please review the sources and consult a lawyer."
        )

    latency_ms = int((time.time() - started) * 1000)
    full_answer = raw.strip() + DISCLAIMER

    citations = [
        {
            "index": i + 1,
            "source_type": c["source_type"],
            "source_id": c["source_id"],
            "chunk_index": c["chunk_index"],
            "score": float(c.get("score", 0)),
            "snippet": c["text"][:180],
        }
        for i, c in enumerate(chunks)
    ]

    log_query(
        user_id=user_id,
        query=question,
        response=full_answer,
        citations=citations,
        model=f"gemini:{CHAT_MODEL}",
        latency_ms=latency_ms,
        token_count_in=0,
        token_count_out=0,
        guardrails_triggered=["disclaimer_appended", "context_only", "gemini"],
    )

    return {
        "answer": full_answer,
        "citations": citations,
        "model": f"gemini:{CHAT_MODEL}",
        "latency_ms": latency_ms,
        "disclaimer": DISCLAIMER.strip(),
    }