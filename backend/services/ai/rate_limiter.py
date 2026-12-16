"""Fixed-window rate limiter. Redis if available, else in-memory."""

from __future__ import annotations

import os
import time
from collections import defaultdict
from threading import Lock

try:
    import redis
    _client = redis.Redis.from_url(os.getenv("REDIS_URL")) if os.getenv("REDIS_URL") else None
except Exception:
    _client = None

_mem_buckets: dict[tuple, list[float]] = defaultdict(list)
_lock = Lock()


def _key(user_id: str, module_key: str) -> str:
    return f"ai:rl:{user_id}:{module_key}"


def check_and_increment(user_id: str, module_key: str, limit_per_hour: int) -> tuple[bool, int]:
    """Returns (allowed, remaining)."""
    now = time.time()
    window_start = now - 3600

    if _client is not None:
        key = _key(user_id, module_key)
        pipe = _client.pipeline()
        pipe.zremrangebyscore(key, 0, window_start)
        pipe.zcard(key)
        pipe.zadd(key, {str(now): now})
        pipe.expire(key, 3600)
        _, count, _, _ = pipe.execute()
        remaining = max(0, limit_per_hour - (count + 1))
        return count < limit_per_hour, remaining

    # in-memory fallback (per-process; fine for single-instance dev)
    with _lock:
        bucket = [t for t in _mem_buckets[_key(user_id, module_key)] if t > window_start]
        allowed = len(bucket) < limit_per_hour
        if allowed:
            bucket.append(now)
        _mem_buckets[_key(user_id, module_key)] = bucket
        return allowed, max(0, limit_per_hour - len(bucket))