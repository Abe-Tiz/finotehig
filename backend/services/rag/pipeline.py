"""End-to-end RAG pipeline: retrieve → context → generate → guardrails."""

from core.logger import get_logger
from services.rag.generation_service import generate
from services.rag.guardrails_service import apply_guardrails
from services.rag.retrieval_service import build_context, retrieve

log = get_logger(__name__)


def ask(
    *,
    user_id: str | None,
    question: str,
    source_types: list[str] | None = None,
    owner_ids: list[str] | None = None,
    top_k: int = 8,
    max_context_chars: int = 6000,
    model: str | None = None,
    min_similarity: float = 0.35,
    include_public_corpus: bool = True,
) -> dict:
    
    chunks = retrieve(
        query=question,
        limit=top_k,
        source_types=source_types,
        owner_ids=owner_ids,
        min_similarity=min_similarity,
        include_public_corpus=include_public_corpus,
    )

    if not chunks:
        from services.rag.gemini_client import chat
        
        system_prompt = (
            "You are a helpful, conversational AI assistant on the Catchy Finote-hig legal platform. "
            "If the user greets you or asks a personal/casual question (e.g., 'hello', 'how are you'), "
            "respond naturally and politely like a friendly assistant. Do NOT add legal disclaimers to casual chat. "
            "However, if the user asks a legal or law-related question, provide a concise and accurate answer "
            "based on general legal knowledge, and end with a brief note that a licensed lawyer must verify all information."
        )
        
        try:
            # No 'prompt=' here. Only 'system=' and 'user='
            answer = chat(
                system=system_prompt,
                user=question
            )
            return {
                "answer": answer,
                "citations": [],
                "model": "gemini:interactive-chat",
                "latency_ms": 0,
                "answer_source": "general",
                "used_general_knowledge": True,
                "guardrails": {
                    "triggers": [],
                    "requires_human_verification": False,
                },
                "disclaimer": None 
            }
        except Exception as e:
            log.exception("Interactive chat fallback failed")
            return {
                "answer": "I'm having trouble connecting to my AI engine right now. Please try again in a moment.",
                "citations": [],
                "model": None,
                "latency_ms": 0,
                "answer_source": "unavailable",
                "guardrails": {"triggers": ["ai_unavailable"], "requires_human_verification": False},
            }

    context = build_context(chunks, max_chars=max_context_chars)
    generated = generate(
        user_id=user_id,
        question=question,
        context=context,
        chunks=chunks,
        model=model,
    )
    guardrails = apply_guardrails(generated["answer"], generated["citations"])

    citations = [
        {
            "index": i,
            "source_type": c["source_type"],
            "source_id": c["source_id"],
            "title": c["metadata"].get("title"),
            "filename": c["metadata"].get("file_name"),
            "case_id": c["metadata"].get("case_id"),
            "page": c["metadata"].get("page"),
            "snippet": (c["text"] or "")[:200].strip(),
            "score": round(c.get("score", 0), 3),
        }
        for i, c in enumerate(chunks, start=1)
    ]

    has_public = any(
        c.get("source_type") in ("proclamation", "regulation", "directive")
        for c in chunks
    )
    answer_source = "public_law" if has_public else "documents"

    return {
        **generated,
        "citations": citations,
        "answer_source": answer_source,
        "used_general_knowledge": False,
        "guardrails": guardrails,
    }