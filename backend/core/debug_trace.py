# backend/core/debug_trace.py
"""Centralized request/response tracer & investigation log reader.

Default enable state comes from env var `DEBUG_TRACE` (defaults to ON in debug mode),
and can be toggled dynamically at runtime via Admin API (`POST /api/v1/admin/trace-logs/config`)
backed by Redis (with in-process fallback).

Install once in create_app():

    from core.debug_trace import install_debug_trace
    install_debug_trace(app)
"""

from __future__ import annotations

import json
import logging
import os
import time
import uuid
from collections import deque
from flask import g, request

from core.logger import LOGS_DIR

log = logging.getLogger("debug.trace")

_TRACE_REDIS_KEY = "cfg:debug_trace"
_CACHE_TTL_SECONDS = 2.0

_state = {
    "enabled": False,
    "full_body": False,
    "log_options": False,
    "env_default": False,
    "last_sync": 0.0,
}

# Paths we don't want to spam the console/investigation log for.
SKIP_PREFIXES = (
    "/health",
    "/ready",
    "/live",
    "/socket.io",
    "/static",
    "/favicon",
)

# Keys we never print.
REDACT_KEYS = {
    "password",
    "old_password",
    "new_password",
    "confirm_password",
    "token",
    "access_token",
    "refresh_token",
    "authorization",
    "secret",
    "mfa_secret",
    "api_key",
    "webhook_secret",
}


def _env_bool(name: str, default: str = "0") -> bool:
    return os.getenv(name, default).strip().lower() in ("1", "true", "yes", "on")


def _redact(obj):
    if isinstance(obj, dict):
        return {
            k: ("<redacted>" if str(k).lower() in REDACT_KEYS else _redact(v))
            for k, v in obj.items()
        }
    if isinstance(obj, list):
        return [_redact(v) for v in obj]
    return obj


def _clip(s, n=1000):
    s = str(s)
    return s if len(s) <= n else s[:n] + f"…(+{len(s) - n})"


def _sync_from_redis(force: bool = False) -> None:
    now = time.monotonic()
    if not force and (now - _state["last_sync"]) < _CACHE_TTL_SECONDS:
        return
    _state["last_sync"] = now
    try:
        from core.cache import get_redis
        r = get_redis()
        if not r:
            return
        raw = r.get(_TRACE_REDIS_KEY)
        if not raw:
            return
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        cfg = json.loads(raw)
        if isinstance(cfg, dict):
            if "enabled" in cfg:
                _state["enabled"] = bool(cfg["enabled"])
            if "full_body" in cfg:
                _state["full_body"] = bool(cfg["full_body"])
            if "log_options" in cfg:
                _state["log_options"] = bool(cfg["log_options"])
    except Exception:
        pass


def get_trace_config() -> dict:
    _sync_from_redis()
    inv_path = LOGS_DIR / "investigation.log"
    return {
        "enabled": _state["enabled"],
        "full_body": _state["full_body"],
        "log_options": _state["log_options"],
        "env_default": _state["env_default"],
        "log_file": str(inv_path),
        "log_size_bytes": inv_path.stat().st_size if inv_path.exists() else 0,
    }


def set_trace_config(
    *,
    enabled: bool | None = None,
    full_body: bool | None = None,
    log_options: bool | None = None,
    actor_id: str | None = None,
) -> dict:
    _sync_from_redis(force=True)
    if enabled is not None:
        _state["enabled"] = bool(enabled)
    if full_body is not None:
        _state["full_body"] = bool(full_body)
    if log_options is not None:
        _state["log_options"] = bool(log_options)
    _state["last_sync"] = time.monotonic()

    payload = {
        "enabled": _state["enabled"],
        "full_body": _state["full_body"],
        "log_options": _state["log_options"],
    }
    try:
        from core.cache import get_redis
        r = get_redis()
        if r:
            r.set(_TRACE_REDIS_KEY, json.dumps(payload))
    except Exception:
        pass

    log.warning(
        "Trace logging config updated by actor=%s -> enabled=%s full_body=%s log_options=%s",
        actor_id or "system",
        _state["enabled"],
        _state["full_body"],
        _state["log_options"],
    )
    return get_trace_config()


def is_trace_enabled() -> bool:
    _sync_from_redis()
    return _state["enabled"]


def install_debug_trace(app):
    default_enabled = _env_bool("DEBUG_TRACE", "1" if app.debug else "0")
    _state["enabled"] = default_enabled
    _state["full_body"] = _env_bool("DEBUG_TRACE_FULL", "0")
    _state["log_options"] = _env_bool("DEBUG_TRACE_OPTIONS", "0")
    _state["env_default"] = default_enabled
    _sync_from_redis(force=True)

    @app.before_request
    def _trace_begin():
        path = request.path or "/"
        # Every request, including health checks and static routes, gets a
        # server-generated correlation ID. Never trust caller supplied IDs as
        # log fields: they can contain arbitrary text or collide with traces.
        g._trace_id = uuid.uuid4().hex
        g.request_id = g._trace_id
        g._trace_start = time.perf_counter()
        request_id = g._trace_id
        request.environ["catchy.request_id"] = request_id
        if path.startswith(SKIP_PREFIXES):
            return
        # Keep response telemetry in production even when verbose tracing is off.
        # Request details are recorded only for mutations or when tracing is enabled.
        if not is_trace_enabled() and request.method not in {"POST", "PUT", "PATCH", "DELETE"}:
            return
        if request.method == "OPTIONS" and not _state["log_options"]:
            return

        actor = getattr(g, "current_user", None) or {}
        actor_id = actor.get("id") if isinstance(actor, dict) else None
        actor_roles = actor.get("roles") if isinstance(actor, dict) else None

        # Do not persist request values. They commonly contain credentials,
        # legal case details, contact information, or payment metadata.
        g._trace_query = sorted(request.args.keys())
        has_body = request.content_length not in (None, 0)

        log.info(
            "→ [%s] %s %s | actor=%s roles=%s | query=%s | body=%s",
            g._trace_id,
            request.method,
            path,
            actor_id or "-",
            actor_roles or "-",
            g._trace_query,
            has_body,
            extra={
                "action": "http_request",
                "investigation_data": {
                    "query_keys": g._trace_query,
                    "has_body": has_body,
                    "user_agent": request.headers.get("User-Agent", "")[:160],
                },
            },
        )

    @app.after_request
    def _trace_end(response):
        if getattr(g, "_trace_id", None):
            response.headers.setdefault("X-Request-ID", g._trace_id)

        try:
            elapsed = max(0, time.perf_counter() - getattr(g, "_trace_start", time.perf_counter()))
            ms = round(elapsed * 1000, 1)
            try:
                from core.observability import observe_request
                route = request.url_rule.rule if request.url_rule else "unmatched"
                observe_request(request.method, route, response.status_code, elapsed)
            except Exception:
                log.exception("Could not record HTTP metrics")
            summary = "response omitted"
            level = logging.ERROR if response.status_code >= 500 else (
                logging.WARNING if response.status_code >= 400 else logging.INFO
            )
            log.log(
                level,
                "← [%s] %s %s | %s | %sms | %s",
                g._trace_id,
                request.method,
                request.path,
                response.status_code,
                ms,
                summary,
                extra={
                    "action": "http_response",
                    "status_code": response.status_code,
                    "duration_ms": ms,
                    "investigation_data": {"summary": summary},
                },
            )
            if ms >= 1000:
                log.warning("Slow request [%s] %s %s took %sms", g._trace_id, request.method, request.path, ms,
                            extra={"action": "slow_request", "duration_ms": ms, "status_code": response.status_code})
        except Exception as e:
            log.warning("trace after_request failed: %s", e)
        return response

    @app.teardown_request
    def _trace_teardown(exc):
        if exc is None or not hasattr(g, "_trace_start"):
            return
        log.exception(
            "✗ [%s] %s %s raised %s",
            getattr(g, "_trace_id", "-"),
            request.method,
            request.path,
            type(exc).__name__,
            extra={"action": "http_exception"},
        )

    log.info(
        "debug tracer initialized (enabled=%s, full_body=%s)",
        _state["enabled"],
        _state["full_body"],
    )


def read_investigation_logs(
    *,
    limit: int = 100,
    level: str | None = None,
    request_id: str | None = None,
    user_id: str | None = None,
    q: str | None = None,
    method: str | None = None,
    status_min: int | None = None,
    category: str | None = None,
) -> list[dict]:
    """Read and filter recent JSON entries from logs/investigation.log (newest first)."""
    inv_file = LOGS_DIR / "investigation.log"
    if not inv_file.exists():
        inv_file = LOGS_DIR / "app.log"
    if not inv_file.exists():
        return []

    limit = max(1, min(int(limit or 100), 500))
    # Scan a generous tail window so filtering still yields up to `limit` matches
    tail_window = max(limit * 10, 1000)
    lines: deque[str] = deque(maxlen=tail_window)
    try:
        with inv_file.open("r", encoding="utf-8", errors="replace") as fh:
            for line in fh:
                lines.append(line)
    except Exception:
        return []

    level_u = level.upper().strip() if level else ""
    req_f = request_id.strip().lower() if request_id else ""
    uid_f = user_id.strip().lower() if user_id else ""
    q_f = q.strip().lower() if q else ""
    method_f = method.strip().upper() if method else ""
    category_f = category.strip().lower() if category else ""

    results: list[dict] = []
    for raw in reversed(lines):
        raw = raw.strip()
        if not raw:
            continue
        try:
            entry = json.loads(raw)
        except Exception:
            continue

        if level_u and str(entry.get("level", "")).upper() != level_u:
            continue
        if req_f and req_f not in str(entry.get("request_id", "")).lower():
            continue
        if uid_f and uid_f not in str(entry.get("user_id", "")).lower():
            continue
        if method_f and str(entry.get("method", "")).upper() != method_f:
            continue
        if status_min is not None:
            try:
                if int(entry.get("status_code") or 0) < status_min:
                    continue
            except (TypeError, ValueError):
                continue
        if category_f:
            action = str(entry.get("action", "")).lower()
            logger_name = str(entry.get("logger", "")).lower()
            level_name = str(entry.get("level", "")).lower()
            if category_f == "http" and action not in {"http_request", "http_response", "http_exception"}:
                continue
            if category_f == "security" and not any(token in logger_name for token in ("auth", "permission", "security")):
                continue
            if category_f == "critical" and level_name != "critical":
                continue
            if category_f == "errors" and level_name not in {"error", "critical"}:
                continue
        if q_f:
            haystack = json.dumps(entry, ensure_ascii=False).lower()
            if q_f not in haystack:
                continue

        results.append(entry)
        if len(results) >= limit:
            break

    return results


def summarize_investigation_logs() -> dict:
    """Summarize recent operational logs for the admin monitoring view."""
    entries = read_investigation_logs(limit=500)
    counts = {"critical": 0, "errors": 0, "warnings": 0, "http_failures": 0, "mutations": 0}
    for entry in entries:
        level = str(entry.get("level", "")).upper()
        if level == "CRITICAL":
            counts["critical"] += 1
        if level in {"ERROR", "CRITICAL"}:
            counts["errors"] += 1
        if level == "WARNING":
            counts["warnings"] += 1
        try:
            status_code = int(entry.get("status_code") or 0)
        except (TypeError, ValueError):
            status_code = 0
        if status_code >= 400:
            counts["http_failures"] += 1
        if entry.get("method") in {"POST", "PUT", "PATCH", "DELETE"} and entry.get("action") == "http_request":
            counts["mutations"] += 1
    return counts


def _summarize(body):
    """Turn any response body into a one-line summary."""
    if body is None:
        return "empty"
    if not isinstance(body, dict):
        return _clip(body, 200)

    if body.get("error"):
        err = body["error"]
        return f"error:{err.get('code', '?')} | {str(err.get('message', ''))[:80]}"

    data = body.get("data")
    if data is None:
        return f"keys={list(body.keys())}"
    if isinstance(data, list):
        return f"list[{len(data)}]"
    if isinstance(data, dict):
        keys = list(data.keys())[:8]
        return f"dict keys={keys}"
    return f"data={_clip(data, 120)}"
