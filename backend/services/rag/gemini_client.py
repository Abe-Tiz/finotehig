"""
Google Gemini client for RAG — chat, JSON mode, embeddings.

Uses the official `google-genai` SDK.
Handles:
- Task-aware embeddings (query vs document prefixes)
- Structured JSON output
- Rate limit detection (429) with exponential backoff + jitter
- Model fallback (404/400)
- Graceful degradation when API key missing
"""

from __future__ import annotations

import os
import time
import random
from typing import Any

from core.exceptions import BusinessRuleError
from core.logger import get_logger

log = get_logger(__name__)

# ================================================================
# DEFAULT MODELS (Based on 2026 deprecation notices)
# ================================================================
API_KEY = os.getenv("GEMINI_API_KEY", "")
CHAT_MODEL = os.getenv("GEMINI_CHAT_MODEL", "gemini-3.8-flash")
EMBED_MODEL = os.getenv("GEMINI_EMBED_MODEL", "gemini-embedding-2")

EMBED_DIM = int(os.getenv("GEMINI_EMBED_DIM", "768"))
TEMPERATURE = float(os.getenv("GEMINI_TEMPERATURE", "0.1"))
TOP_P = float(os.getenv("GEMINI_TOP_P", "0.9"))
MAX_OUTPUT = int(os.getenv("GEMINI_MAX_OUTPUT_TOKENS", "2048"))
TIMEOUT = int(os.getenv("GEMINI_TIMEOUT", "60"))

_client = None


class GeminiUnavailableError(BusinessRuleError):
    error_code = "gemini_unavailable"
    message = "Gemini API is unavailable. Check GEMINI_API_KEY and network."


class GeminiQuotaError(BusinessRuleError):
    error_code = "gemini_quota_exceeded"
    message = "Gemini API quota exceeded. Try again later or use a different key."


# ------------------------------------------------------------------
# Client Initialization
# ------------------------------------------------------------------
def _get_client():
    global _client
    if _client is not None:
        return _client

    if not API_KEY:
        raise GeminiUnavailableError(
            "GEMINI_API_KEY not set. Get a key at "
            "https://aistudio.google.com/app/apikey"
        )

    try:
        from google import genai
        _client = genai.Client(api_key=API_KEY)
        log.info("Gemini client initialized (chat=%s, embed=%s)", CHAT_MODEL, EMBED_MODEL)
        return _client
    except ImportError as e:
        raise GeminiUnavailableError(
            "google-genai not installed. Run: pip install google-genai==2.6.0"
        ) from e


def is_available() -> bool:
    try:
        _get_client()
        return True
    except Exception:
        return False


def health() -> dict:
    return {
        "available": is_available(),
        "chat_model": CHAT_MODEL,
        "embed_model": EMBED_MODEL,
        "embed_dim": EMBED_DIM,
        "api_key_set": bool(API_KEY),
    }


# FALLBACK MODELS
FALLBACK_MODELS = [
    m.strip() for m in os.getenv(
        "GEMINI_FALLBACK_MODELS",
        "gemini-3.8-flash,gemini-3.5-flash,gemini-flash-latest"
    ).split(",")
    if m.strip()
]


def _is_transient_error(e: Exception) -> bool:
    """503 UNAVAILABLE, 429 quota, timeouts — all retryable."""
    err_str = str(e).lower()
    return any(k in err_str for k in (
        "503", "unavailable", "high demand",
        "429", "quota", "rate", "exhausted", "limit",
        "timeout", "deadline exceeded",
    ))


def _is_model_error(e: Exception) -> bool:
    """404 or 400 — model doesn't exist or is misconfigured."""
    err_str = str(e).lower()
    return any(k in err_str for k in (
        "404", "not_found", "not found",
        "no longer available",
        "400", "invalid model",
    ))


# ------------------------------------------------------------------
# Chat (with Fallback & Backoff)
# ------------------------------------------------------------------
def chat(
    *,
    system: str,
    user: str,
    model: str | None = None,
    max_tokens: int | None = None,
    json_mode: bool = False,
) -> str:
    """
    Run a chat completion with multi-model fallback.
    Uses Exponential Backoff with Full Jitter for 429/503 errors.
    """
    client = _get_client()
    max_tokens = max_tokens or MAX_OUTPUT

    # Build model chain: requested first, then fallbacks (no duplicates)
    chain: list[str] = []
    primary = model or CHAT_MODEL
    chain.append(primary)
    for m in FALLBACK_MODELS:
        if m not in chain:
            chain.append(m)

    last_err = None

    for model_idx, current_model in enumerate(chain):
        log.info("Gemini: trying model %d/%d: %s",
                 model_idx + 1, len(chain), current_model)

        # Retry each model up to 4 times
        for attempt in range(4):
            try:
                from google.genai import types

                config_kwargs: dict = {
                    "system_instruction": system,
                    "max_output_tokens": max_tokens,
                    "thinking_config": types.ThinkingConfig(thinking_level="medium"),
                }
                if json_mode:
                    config_kwargs["response_mime_type"] = "application/json"

                config = types.GenerateContentConfig(**config_kwargs)

                response = client.models.generate_content(
                    model=current_model,
                    contents=user,
                    config=config,
                )
                
                if model_idx > 0:
                    log.info(" Fallback model %s succeeded", current_model)
                return response.text or ""

            except Exception as e:
                last_err = e
                err_str = str(e).lower()

                # 404/400 — model is bad; skip to next model immediately
                if _is_model_error(e):
                    log.warning("Model %s not available: %s", current_model, err_str[:200])
                    break 

                # 401/auth — no point retrying any model
                if any(k in err_str for k in ("api key", "permission", "unauthenticated", "401", "403")):
                    raise GeminiUnavailableError(f"Auth error: {e}") from e

                # 503/429 — transient; retry with backoff
                if _is_transient_error(e):
                    base_wait = 5
                    max_wait = 60
                    # Exponential delay: 5, 10, 20, 40...
                    exp_delay = min(max_wait, base_wait * (2 ** attempt))
                    # Add random jitter (0 to 1 seconds)
                    wait_time = exp_delay + random.uniform(0, 1)
                    
                    log.warning(
                        "Model %s transient error (attempt %d/4): %s — waiting %.1fs",
                        current_model, attempt + 1, err_str[:120], wait_time
                    )
                    
                    if attempt < 3:
                        time.sleep(wait_time)
                        continue
                        
                    log.warning("Model %s exhausted retries, trying next model", current_model)
                    break

                # Unknown error
                log.exception("Gemini chat failed (model=%s): %s", current_model, e)
                if attempt < 3:
                    time.sleep(2)

    raise GeminiUnavailableError(
        f"All Gemini models unavailable after retries. Last error: {last_err}"
    )


def chat_json(
    *,
    system: str,
    user: str,
    model: str | None = None,
    max_tokens: int | None = None,
) -> dict:
    """
    Run a chat completion expecting JSON. Uses response_mime_type.
    Parses safely even if Gemini returns fenced JSON.
    """
    enhanced = (
        system
        + "\n\nReturn ONLY a valid JSON object. No markdown, no code fences, no extra text."
    )
    raw = chat(
        system=enhanced,
        user=user,
        model=model,
        max_tokens=max_tokens,
        json_mode=True,
    )
    return _parse_json(raw)


def _parse_json(raw: str) -> dict:
    import json
    import re

    if not raw:
        return {}

    # Strip fences just in case
    raw = re.sub(r"^```(?:json)?\s*", "", raw.strip())
    raw = re.sub(r"\s*```$", "", raw)

    start = raw.find("{")
    end = raw.rfind("}")
    if start == -1 or end == -1 or end < start:
        log.warning("No JSON object in Gemini output")
        return {}

    snippet = raw[start:end + 1]
    try:
        return json.loads(snippet)
    except json.JSONDecodeError:
        snippet = snippet.replace("'", '"')
        snippet = re.sub(r",\s*}", "}", snippet)
        snippet = re.sub(r",\s*]", "]", snippet)
        try:
            return json.loads(snippet)
        except json.JSONDecodeError:
            log.warning("JSON parse failed after repair")
            return {}


# ------------------------------------------------------------------
# Embeddings (Task-Aware)
# ------------------------------------------------------------------
def _prepare_query(text: str) -> str:
    """Format query for embedding (asymmetric retrieval)."""
    return f"task: question answering | query: {text}"


def _prepare_document(text: str, title: str | None = None) -> str:
    """Format document chunk for embedding."""
    return f"title: {title or 'none'} | text: {text}"


def embed_queries(texts: list[str], *, model: str | None = None) -> list[list[float]]:
    """Embed query texts with the correct task prefix."""
    return _embed([_prepare_query(t) for t in texts], model=model)


def embed_documents(
    texts: list[str],
    *,
    titles: list[str | None] | None = None,
    model: str | None = None,
) -> list[list[float]]:
    """Embed document chunks with title prefix."""
    titles = titles or [None] * len(texts)
    prepared = [_prepare_document(t, title) for t, title in zip(texts, titles)]
    return _embed(prepared, model=model)


def _embed(texts: list[str], *, model: str | None = None) -> list[list[float]]:
    """Raw embedding call — handles batching + retries."""
    if not texts:
        return []

    client = _get_client()
    model = model or EMBED_MODEL

    try:
        from google.genai import types
    except ImportError as e:
        raise GeminiUnavailableError("google-genai not installed") from e

    out: list[list[float]] = []
    BATCH = 100

    for i in range(0, len(texts), BATCH):
        batch = texts[i:i + BATCH]

        last_err = None
        for attempt in range(3):
            try:
                result = client.models.embed_content(
                    model=model,
                    contents=batch,
                    config=types.EmbedContentConfig(
                        output_dimensionality=EMBED_DIM,
                    ),
                )
                for emb in result.embeddings:
                    out.append(list(emb.values))
                break

            except Exception as e:
                err_str = str(e).lower()
                if "429" in err_str or "quota" in err_str or "rate" in err_str:
                    wait_time = (5 * (attempt + 1)) + random.uniform(0, 2)
                    log.warning("Gemini embed rate limit (attempt %d) — waiting %.1fs", attempt + 1, wait_time)
                    last_err = GeminiQuotaError()
                    if attempt < 2:
                        time.sleep(wait_time)
                        continue
                    raise last_err from e
                    
                log.exception("Gemini embed failed: %s", e)
                last_err = e
                if attempt < 2:
                    time.sleep(2)

        if last_err and not out:
            raise GeminiUnavailableError(f"Embedding failed: {last_err}")

    return out


def embed_query_one(text: str, *, model: str | None = None) -> list[float]:
    return embed_queries([text], model=model)[0]


def embed_document_one(text: str, title: str | None = None, *, model: str | None = None) -> list[float]:
    return embed_documents([text], titles=[title], model=model)[0]


def embedding_dim(*, model: str | None = None) -> int:
    return len(embed_query_one("probe", model=model))


def warmup() -> dict:
    """Verify API key + models work."""
    if not API_KEY:
        raise GeminiUnavailableError("GEMINI_API_KEY missing")
    chat(system="Reply in one word.", user="Say OK.", max_tokens=5)
    embed_query_one("warmup")
    return health()