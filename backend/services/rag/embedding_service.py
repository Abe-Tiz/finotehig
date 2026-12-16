"""Embedding service — via Google Gemini (gemini-embedding-2, 768-dim)."""

from __future__ import annotations
import os
from core.logger import get_logger
from services.rag.gemini_client import (
    embed_document_one,
    embed_documents,
    embed_query_one,
    embed_queries,
)

log = get_logger(__name__)
DEFAULT_MODEL = os.getenv("GEMINI_EMBED_MODEL", "gemini-embedding-2")

def chunk_text(text: str, *, chunk_size: int = 800, overlap: int = 120) -> list[str]:
    if not text:
        return []
    text = text.strip()
    if len(text) <= chunk_size:
        return [text]

    chunks: list[str] = []
    start = 0
    while start < len(text):
        end = min(start + chunk_size, len(text))
        if end < len(text):
            boundary = max(
                text.rfind(". ", start, end),
                text.rfind(".\n", start, end),
                text.rfind("\n\n", start, end),
            )
            if boundary > start + chunk_size // 2:
                end = boundary + 1
        chunks.append(text[start:end].strip())
        start = end - overlap if end < len(text) else len(text)
    return [c for c in chunks if c]

def embed_texts(
    texts: list[str],
    *,
    as_documents: bool = True,
    titles: list[str | None] | None = None,
    model: str | None = None,
) -> list[list[float]]:
    if not texts:
        return []
    model = model or DEFAULT_MODEL

    #  Batch processing to avoid API limits (handled inside gemini_client)
    if as_documents:
        return embed_documents(texts, titles=titles, model=model)
    return embed_queries(texts, model=model)

def embed_query(query: str, *, model: str | None = None) -> list[float]:
    if not query or not query.strip():
        raise ValueError("Query cannot be empty.")
    return embed_query_one(query, model=model or DEFAULT_MODEL)

def get_embedding_dim() -> int:
    from services.rag.gemini_client import embedding_dim
    return embedding_dim(model=DEFAULT_MODEL)

def warmup() -> None:
    from services.rag.gemini_client import warmup as gem_warmup
    gem_warmup()
    log.info("Gemini embedding service warmed (%s)", DEFAULT_MODEL)


