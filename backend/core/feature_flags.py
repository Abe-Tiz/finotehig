"""
Payment Toggle Service — SRS §3.9 / FR-83 → FR-89 / NFR-19 / NFR-20.

Responsibilities:
- Read/write the global + per-module payment toggle.
- Propagate changes within NFR-19 (<5s) via Redis pub/sub.
- Log every change immutably (FR-85).
- Guard other services: raise PaymentsDisabledError when OFF.
- Never modify already-paid invoices (FR-88 / NFR-20) — this module only
  controls "new" flows; historical invoices are handled by payment_service.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Optional

import redis

from core.collections import Collections
from core.database import get_collection
from core.exceptions import PaymentsDisabledError, ValidationError
from core.logger import get_logger

log = get_logger(__name__)

# ---------- Scopes ----------
SCOPE_GLOBAL = "global"
SCOPE_CONSULTATION = "consultation"
SCOPE_APPOINTMENT = "appointment"
SCOPE_CASE_SERVICE = "case_service"
SCOPE_WALLET = "wallet"
VALID_SCOPES = {SCOPE_GLOBAL, SCOPE_CONSULTATION, SCOPE_APPOINTMENT, SCOPE_CASE_SERVICE, SCOPE_WALLET}

# ---------- Redis channels & keys ----------
REDIS_KEY_PREFIX = "catchy:flag:payment_toggle:"
REDIS_PUBSUB_CHANNEL = "catchy:flags:payment_toggle"

# ---------- Settings key storage ----------
SETTINGS_KEY = "payment_toggle"

# ---------- In-process cache (fallback when Redis is unavailable) ----------
_local_cache: dict[str, bool] = {}
_redis_client: Optional[redis.Redis] = None


# ==================================================================
# Initialization
# ==================================================================
def init_feature_flags(redis_url: str, default_value: bool = False) -> None:
    """Bootstrap toggle cache on app startup."""
    global _redis_client
    try:
        _redis_client = redis.from_url(redis_url, decode_responses=True)
        _redis_client.ping()
        log.info("Feature flag Redis connected.")
    except Exception as e:  # pragma: no cover
        log.warning("Redis unavailable for feature flags: %s — falling back to in-process cache.", e)
        _redis_client = None

    # Ensure toggles exist in DB. If the DB is temporarily unavailable during
    # startup, seed process/Redis caches with safe config defaults and continue;
    # normal DB-backed changes will resume when MongoDB reconnects.
    for scope in VALID_SCOPES:
        # Wallets are already in use. A new wallet switch must not disable them
        # on deployment when no wallet-specific setting exists yet.
        scope_default = True if scope == SCOPE_WALLET else default_value
        try:
            _ensure_scope_exists(scope, scope_default)
        except Exception as e:
            _write_cache(scope, scope_default)
            log.warning("Could not load feature flag %s from MongoDB; using startup default: %s", scope, e)


def _settings_key(scope: str) -> str:
    return f"{SETTINGS_KEY}:{scope}"


def _redis_key(scope: str) -> str:
    return f"{REDIS_KEY_PREFIX}{scope}"


def _ensure_scope_exists(scope: str, default_value: bool) -> None:
    coll = get_collection(Collections.SETTINGS)
    key = _settings_key(scope)
    existing = coll.find_one({"key": key})
    if not existing:
        coll.insert_one(
            {
                "key": key,
                "value": default_value,
                "category": "payment",
                "data_type": "bool",
                "description": f"Payment toggle for scope '{scope}' (SRS FR-83/FR-84).",
                "updated_at": datetime.now(timezone.utc),
            }
        )
        _write_cache(scope, default_value)
        log.info("Seeded payment toggle scope=%s default=%s", scope, default_value)


# ==================================================================
# Cache
# ==================================================================
def _write_cache(scope: str, value: bool) -> None:
    _local_cache[scope] = value
    if _redis_client:
        try:
            _redis_client.set(_redis_key(scope), "1" if value else "0")
        except Exception as e:  # pragma: no cover
            log.warning("Redis SET failed for %s: %s", scope, e)


def _read_cache(scope: str) -> Optional[bool]:
    if _redis_client:
        try:
            raw = _redis_client.get(_redis_key(scope))
            if raw is not None:
                return raw == "1"
        except Exception as e:  # pragma: no cover
            log.warning("Redis GET failed for %s: %s", scope, e)
    return _local_cache.get(scope)


def _publish_change(scope: str, value: bool, changed_by: str | None, reason: str) -> None:
    """Publish toggle change so all nodes refresh cache (NFR-19)."""
    if not _redis_client:
        return
    try:
        _redis_client.publish(
            REDIS_PUBSUB_CHANNEL,
            json.dumps(
                {
                    "scope": scope,
                    "value": value,
                    "changed_by": changed_by,
                    "reason": reason,
                    "at": datetime.now(timezone.utc).isoformat(),
                }
            ),
        )
    except Exception as e:  # pragma: no cover
        log.warning("Pub/Sub publish failed for %s: %s", scope, e)


def listen_for_toggle_changes() -> None:
    """
    Blocking listener that updates the local cache when another node
    flips a toggle. Run in a background thread (see app.py).
    """
    if not _redis_client:
        return
    try:
        pubsub = _redis_client.pubsub()
        pubsub.subscribe(REDIS_PUBSUB_CHANNEL)
        log.info("Subscribed to toggle channel %s", REDIS_PUBSUB_CHANNEL)
        for message in pubsub.listen():
            if message.get("type") != "message":
                continue
            try:
                payload = json.loads(message["data"])
                scope = payload.get("scope")
                value = bool(payload.get("value"))
                if scope in VALID_SCOPES:
                    _local_cache[scope] = value
                    log.info("Toggle cache refreshed: %s=%s", scope, value)
            except Exception as e:  # pragma: no cover
                log.warning("Bad toggle payload: %s", e)
    except Exception as e:  # pragma: no cover
        log.warning("Toggle listener terminated: %s", e)


# ==================================================================
# Public API
# ==================================================================
def is_payments_enabled(scope: str = SCOPE_GLOBAL) -> bool:
    """
    Returns True if payments are enabled for the given scope.
    Global OFF overrides everything (per-module toggles only matter when global is ON).
    """
    if scope not in VALID_SCOPES:
        raise ValidationError(f"Invalid payment toggle scope: {scope}")

    global_on = _read_cache(SCOPE_GLOBAL)
    if global_on is None:
        global_on = _load_from_db(SCOPE_GLOBAL)
    if not global_on:
        return False

    if scope == SCOPE_GLOBAL:
        return True

    per_module = _read_cache(scope)
    if per_module is None:
        per_module = _load_from_db(scope)
    return bool(per_module)


def is_wallet_enabled() -> bool:
    """Whether new wallet operations are enabled, independent of gateway mode."""
    enabled = _read_cache(SCOPE_WALLET)
    if enabled is None:
        enabled = _load_from_db(SCOPE_WALLET)
    return bool(enabled)


def _load_from_db(scope: str) -> bool:
    doc = get_collection(Collections.SETTINGS).find_one({"key": _settings_key(scope)})
    value = bool(doc["value"]) if doc else False
    _write_cache(scope, value)
    return value


def require_payments_enabled(scope: str = SCOPE_GLOBAL) -> None:
    """Guard used by payment/consultation/appointment services."""
    if not is_payments_enabled(scope):
        raise PaymentsDisabledError(
            "Payments are disabled (Pilot Mode). This flow is free."
        )


def set_toggle(
    *,
    scope: str,
    enabled: bool,
    changed_by: str,
    reason: str,
    scheduled_for: datetime | None = None,
) -> dict:
    """
    Flip the toggle for a scope. Writes audit log (FR-85) and publishes change.
    When scheduled_for is provided, the change is deferred (FR-89).
    """
    if scope not in VALID_SCOPES:
        raise ValidationError(f"Invalid scope: {scope}")
    if not reason or len(reason.strip()) < 3:
        raise ValidationError("A reason (≥3 chars) is required to change the payment toggle.")

    # Fetch previous value
    coll = get_collection(Collections.SETTINGS)
    key = _settings_key(scope)
    existing = coll.find_one({"key": key}) or {}
    previous = bool(existing.get("value", False))

    now = datetime.now(timezone.utc)

    # Log every attempt (FR-85)
    log_entry = {
        "scope": scope,
        "previous_value": previous,
        "new_value": bool(enabled),
        "reason": reason,
        "changed_by": changed_by,
        "scheduled_for": scheduled_for,
        "applied_at": None if scheduled_for else now,
        "created_at": now,
    }
    get_collection(Collections.PAYMENT_TOGGLE_LOGS).insert_one(log_entry)

    if scheduled_for:
        # Store the intent; a background job will apply it later
        coll.update_one(
            {"key": f"{SETTINGS_KEY}:scheduled:{scope}"},
            {
                "$set": {
                    "key": f"{SETTINGS_KEY}:scheduled:{scope}",
                    "value": bool(enabled),
                    "scheduled_for": scheduled_for,
                    "reason": reason,
                    "changed_by": changed_by,
                    "updated_at": now,
                }
            },
            upsert=True,
        )
        log.info("Scheduled toggle scope=%s enabled=%s at=%s", scope, enabled, scheduled_for)
        return log_entry

    # Apply immediately
    coll.update_one(
        {"key": key},
        {
            "$set": {
                "value": bool(enabled),
                "updated_by": changed_by,
                "updated_at": now,
            }
        },
        upsert=True,
    )
    _write_cache(scope, bool(enabled))
    _publish_change(scope, bool(enabled), changed_by, reason)

    log.info("Toggle applied: scope=%s enabled=%s by=%s", scope, enabled, changed_by)
    return log_entry


def get_toggle_state() -> dict:
    """Return current state of all scopes (for admin console)."""
    return {
        "global": is_payments_enabled(SCOPE_GLOBAL),
        "consultation": is_payments_enabled(SCOPE_CONSULTATION),
        "appointment": is_payments_enabled(SCOPE_APPOINTMENT),
        "case_service": is_payments_enabled(SCOPE_CASE_SERVICE),
        "wallet_enabled": is_wallet_enabled(),
        "pilot_mode": not is_payments_enabled(SCOPE_GLOBAL),
    }
