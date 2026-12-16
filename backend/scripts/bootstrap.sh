"""Shared bootstrap for Celery worker processes."""

from __future__ import annotations

from threading import Lock

_lock = Lock()
_initialized = False


def ensure_initialized() -> None:
    """Idempotent init: MongoDB, Redis, Gemini health check."""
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

        # Gemini — verify connectivity (best effort)
        try:
            from services.rag.gemini_client import warmup as gem_warmup
            gem_warmup()
        except Exception:
            pass

        _initialized = True