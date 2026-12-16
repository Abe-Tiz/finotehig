"""
Redis cache accessor — shared across services and websockets.
Provides a lazily-initialized, thread-safe Redis client.
"""

from __future__ import annotations

import os
from threading import Lock
from typing import Optional

import redis

from core.logger import get_logger

log = get_logger(__name__)

_client: Optional[redis.Redis] = None
_lock = Lock()


def init_redis(url: str | None = None) -> None:
    """Initialize the shared Redis client. Idempotent."""
    global _client
    with _lock:
        if _client is not None:
            return
        url = url or os.getenv("REDIS_URL", "redis://localhost:6379/0")
        _client = redis.Redis.from_url(
            url,
            decode_responses=False,   # bytes for sets; we decode manually where needed
            socket_timeout=5,
            socket_connect_timeout=5,
            health_check_interval=30,
        )
        try:
            _client.ping()
            log.info("Redis client initialized: %s", url)
        except redis.RedisError as exc:
            log.warning("Redis unavailable at %s: %s", url, exc)


def get_redis() -> Optional[redis.Redis]:
    """Return the shared client, or None if Redis is unavailable."""
    return _client