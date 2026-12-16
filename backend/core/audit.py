# core/audit.py
"""
Audit trail writer — appends to audit_logs collection (immutable).

Two ways to write entries:
  1. Explicit: `write_audit(...)` from a service/handler.
  2. Automatic: `install_audit_hook(app)` — logs every POST/PUT/PATCH/DELETE.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any

from flask import g, request

from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger

log = get_logger(__name__)


# ═══════════════════════════════════════════════════════════════════
# Client metadata
# ═══════════════════════════════════════════════════════════════════

def _client_meta() -> dict[str, str | None]:
    """Extract IP + UA from current request if available."""
    try:
        # ProxyFix is configured at app entry; avoid trusting an arbitrary
        # client-supplied X-Forwarded-For header here.
        ip = request.remote_addr
        ua = request.headers.get("User-Agent")
        return {"ip_address": ip, "user_agent": ua}
    except RuntimeError:
        return {"ip_address": None, "user_agent": None}


# ═══════════════════════════════════════════════════════════════════
# Manual writer (your existing one)
# ═══════════════════════════════════════════════════════════════════

def write_audit(
    *,
    module: str,
    action: str,
    entity_type: str,
    entity_id: Any = None,
    before_state: dict | None = None,
    after_state: dict | None = None,
    actor_id: Any = None,
    actor_role: str | None = None,
    extra: dict | None = None,
) -> None:
    """
    Append an audit entry.
    Called after successful DB writes. Never raises — logs on failure.
    """
    try:
        user = getattr(g, "current_user", None) or {}
        payload = {
            "actor_id": actor_id or user.get("id"),
            "actor_role": actor_role or (user.get("roles") or [None])[0],
            "module": module,
            "action": action,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "before_state": before_state,
            "after_state": after_state,
            "created_at": datetime.now(timezone.utc),
            "source": "explicit",
        }
        payload.update(_client_meta())
        if extra:
            payload.update(extra)
        get_collection(Collections.AUDIT_LOGS).insert_one(payload)
    except Exception as e:  # pragma: no cover
        log.error("Failed to write audit log: %s", e)


def diff_states(before: dict | None, after: dict | None) -> dict:
    """Return only the changed fields (for compact audit entries)."""
    if before is None or after is None:
        return {"before": before, "after": after}
    changed = {
        k: {"from": before.get(k), "to": after.get(k)}
        for k in set(before) | set(after)
        if before.get(k) != after.get(k)
    }
    return changed


# ═══════════════════════════════════════════════════════════════════
# Automatic request-level audit hook
# ═══════════════════════════════════════════════════════════════════

AUDITED_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

# Paths we never audit (health, static, ws, docs, etc.)
SKIP_PATHS = (
    "/health",
    "/ready",
    "/live",
    "/socket.io",
    "/static",
    "/favicon",
    "/docs",
)

# Map the first URL segment to a module name for readability.
MODULE_BY_SEGMENT = {
    "auth": "auth",
    "users": "user",
    "roles": "role",
    "permissions": "permission",
    "settings": "setting",
    "admin": "admin",
    "kyc": "kyc",
    "cases": "case",
    "appointments": "appointment",
    "documents": "document",
    "consultations": "consultation",
    "lawyers": "lawyer",
    "search": "search",
    "notifications": "notification",
    "invoices": "invoice",
    "payments": "payment",
    "wallets": "wallet",
    "withdrawals": "withdrawal",
    "loyalty": "loyalty",
    "ratings": "rating",
    "events": "event",
    "media": "media",
    "courses": "course",
    "credentials": "credential",
    "service-offerings": "service_offering",
    "ai": "ai",
}

# Legacy audit records may contain request data; redact sensitive keys whenever
# these nested fields are displayed or exported.
SENSITIVE_KEYS = {
    "password", "current_password", "new_password", "old_password",
    "password_confirm", "token", "access_token", "refresh_token",
    "authorization", "secret", "api_key", "mfa_code", "otp", "signature",
    "account_number", "phone", "email",
}

# Max length we keep for free-form strings in the audit entry
MAX_STR = 500


def _redact(obj):
    if isinstance(obj, dict):
        return {
            k: ("<redacted>" if k.lower() in SENSITIVE_KEYS else _redact(v))
            for k, v in obj.items()
        }
    if isinstance(obj, list):
        return [_redact(v) for v in obj]
    if isinstance(obj, str) and len(obj) > MAX_STR:
        return obj[:MAX_STR] + f"…(+{len(obj) - MAX_STR})"
    return obj


def _module_for_path(path: str) -> str:
    # path like /api/v1/kyc/<id>/approve
    parts = [p for p in path.split("/") if p]
    if not parts:
        return "unknown"
    # skip 'api' and version
    idx = 0
    if parts[idx] == "api":
        idx += 1
        if idx < len(parts) and re.match(r"^v\d+$", parts[idx]):
            idx += 1
    if idx >= len(parts):
        return "unknown"
    return MODULE_BY_SEGMENT.get(parts[idx], parts[idx])


def _action_for_method(method: str) -> str:
    return {
        "POST":   "create",
        "PUT":    "replace",
        "PATCH":  "update",
        "DELETE": "delete",
    }.get(method, method.lower())


def _entity_id_from_path(path: str) -> str | None:
    """Pick the first 24-hex segment as the entity id (best-effort)."""
    for seg in path.split("/"):
        if re.fullmatch(r"[0-9a-f]{24}", seg):
            return seg
    return None


def install_audit_hook(app):
    """
    Install a global before/after request pair that logs every mutating request.
    Called once from create_app().
    """
    if getattr(app, "_audit_hook_installed", False):
        return
    app._audit_hook_installed = True

    @app.before_request
    def _audit_begin():
        if request.method not in AUDITED_METHODS:
            return
        if request.path.startswith(SKIP_PATHS):
            return

        g._audit = {
            "started_at": datetime.now(timezone.utc),
            "method": request.method,
            "path": request.path,
            "query_keys": sorted(request.args.keys()),
            "has_body": request.content_length not in (None, 0),
        }

    @app.after_request
    def _audit_end(response):
        try:
            ctx = getattr(g, "_audit", None)
            if not ctx:
                return response

            # Skip anything except 2xx that succeeded
            if not (200 <= response.status_code < 300):
                return response

            # Skip empty-body mutations that obviously weren't meaningful
            # (health pings, OPTIONS, etc. — already filtered by method)

            user = getattr(g, "current_user", None) or {}
            actor_id = user.get("id")
            actor_roles = user.get("roles") or []
            actor_role = actor_roles[0] if actor_roles else None

            module = _module_for_path(ctx["path"])
            action = _action_for_method(ctx["method"])
            entity_id = _entity_id_from_path(ctx["path"])

            # Slightly special-case some well-known routes so the action reads nicely
            parts = [p for p in ctx["path"].split("/") if p]
            tail = parts[-1] if parts else ""

            if tail in ("approve", "verify", "publish", "accept", "reject", "process", "complete"):
                action = tail

            entry = {
                "actor_id": actor_id,
                "actor_role": actor_role,
                "module": module,
                "action": action,
                "entity_type": module,
                "entity_id": entity_id,
                "request_method": ctx["method"],
                "request_path": ctx["path"],
                "request_query_keys": ctx["query_keys"] or None,
                "request_body_present": ctx["has_body"],
                "status_code": response.status_code,
                "created_at": datetime.now(timezone.utc),
                "source": "auto",
            }

            # Response body — trim to a summary (avoid storing huge payloads)
            try:
                rj = response.get_json(silent=True)
                if isinstance(rj, dict):
                    data = rj.get("data")
                    if isinstance(data, dict):
                        entry["response_summary"] = {
                            k: data.get(k)
                            for k in ("_id", "id", "status", "success", "message")
                            if k in data
                        }
                    elif isinstance(data, list):
                        entry["response_summary"] = {"count": len(data)}
                    elif rj.get("message"):
                        entry["response_summary"] = {"message": rj["message"]}
            except Exception:
                pass

            entry.update(_client_meta())

            get_collection(Collections.AUDIT_LOGS).insert_one(entry)
        except Exception as e:
            log.error("Auto-audit failed: %s", e)

        return response














# """
# Audit trail writer — appends to audit_logs collection (immutable).
# Called from services when state changes occur.
# """

# from __future__ import annotations

# from datetime import datetime, timezone
# from typing import Any

# from flask import g, request

# from core.collections import Collections
# from core.database import get_collection
# from core.logger import get_logger

# log = get_logger(__name__)


# def _client_meta() -> dict[str, str | None]:
#     """Extract IP + UA from current request if available."""
#     try:
#         ip = request.headers.get("X-Forwarded-For", request.remote_addr)
#         ua = request.headers.get("User-Agent")
#         return {"ip_address": ip, "user_agent": ua}
#     except RuntimeError:
#         return {"ip_address": None, "user_agent": None}


# def write_audit(
#     *,
#     module: str,
#     action: str,
#     entity_type: str,
#     entity_id: Any = None,
#     before_state: dict | None = None,
#     after_state: dict | None = None,
#     actor_id: Any = None,
#     actor_role: str | None = None,
#     extra: dict | None = None,
# ) -> None:
#     """
#     Append an audit entry.
#     Called after successful DB writes. Never raises — logs on failure.
#     """
#     try:
#         user = getattr(g, "current_user", None) or {}
#         payload = {
#             "actor_id": actor_id or user.get("id"),
#             "actor_role": actor_role or (user.get("roles") or [None])[0],
#             "module": module,
#             "action": action,
#             "entity_type": entity_type,
#             "entity_id": entity_id,
#             "before_state": before_state,
#             "after_state": after_state,
#             "created_at": datetime.now(timezone.utc),
#         }
#         payload.update(_client_meta())
#         if extra:
#             payload.update(extra)
#         get_collection(Collections.AUDIT_LOGS).insert_one(payload)
#     except Exception as e:  # pragma: no cover
#         log.error("Failed to write audit log: %s", e)


# def diff_states(before: dict | None, after: dict | None) -> dict:
#     """Return only the changed fields (for compact audit entries)."""
#     if before is None or after is None:
#         return {"before": before, "after": after}
#     changed = {
#         k: {"from": before.get(k), "to": after.get(k)}
#         for k in set(before) | set(after)
#         if before.get(k) != after.get(k)
#     }
#     return changed
