"""
Shared bootstrap helpers for Celery worker processes.

Celery workers are separate processes from the Flask app — they don't
inherit the initialized MongoDB/Redis state. This module provides an
idempotent initializer that both the worker_process_init signal and
individual tasks can call safely.
"""

from __future__ import annotations

from threading import Lock

_lock = Lock()
_initialized = False


def ensure_initialized() -> None:
    """Idempotent initialization of MongoDB, Redis, and local AI models."""
    global _initialized
    with _lock:
        if _initialized:
            return

        from config import get_config
        from core.database import MongoDB
        from core.logger import configure_logging

        cfg = get_config()
        configure_logging(cfg.LOG_LEVEL, cfg.LOG_FORMAT)

        MongoDB.init(
            uri=cfg.MONGO_URI,
            db_name=cfg.MONGO_DB_NAME,
            max_pool_size=cfg.MONGO_MAX_POOL_SIZE,
        )

        try:
            from core.feature_flags import init_feature_flags
            init_feature_flags(
                redis_url=cfg.REDIS_URL,
                default_value=cfg.PAYMENT_TOGGLE_DEFAULT,
            )
        except Exception:
            pass

        # Warm up local AI models so tasks don't pay load cost
        try:
            from services.rag.embedding_service import warmup as emb_warmup
            emb_warmup()
        except Exception:
            pass

        try:
            from services.rag.llm_local import warmup as llm_warmup
            llm_warmup()
        except Exception:
            pass

        _initialized = True