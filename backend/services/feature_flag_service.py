"""
Feature flag / payment toggle service — admin-facing wrapper.
SRS §3.9 (FR-83 → FR-89), NFR-19, NFR-20.
"""

from __future__ import annotations

from datetime import datetime

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import ValidationError
from core.feature_flags import (
    SCOPE_GLOBAL,
    VALID_SCOPES,
    get_toggle_state,
    is_payments_enabled,
    require_payments_enabled,
    set_toggle,
)
from core.logger import get_logger
from models.payment_toggle_log import list_toggle_logs
from services.notification_service import notify_admins

log = get_logger(__name__)


def get_state() -> dict:
    """Return current toggle state for all scopes."""
    return get_toggle_state()


def is_enabled(scope: str = SCOPE_GLOBAL) -> bool:
    return is_payments_enabled(scope)


def enforce_enabled(scope: str = SCOPE_GLOBAL) -> None:
    """Used by payment-dependent services to guard flows."""
    require_payments_enabled(scope)


def flip_toggle(
    *,
    scope: str,
    enabled: bool,
    reason: str,
    actor_id: str,
    scheduled_for: datetime | None = None,
) -> dict:
    """
    Toggle payment on/off for a scope.
    - Logs reason + actor (FR-85).
    - Publishes change for cross-node propagation (NFR-19).
    - Never touches already-paid invoices (NFR-20).
    """
    if scope not in VALID_SCOPES:
        raise ValidationError(f"Invalid scope: {scope}")
    if not reason or len(reason.strip()) < 3:
        raise ValidationError("A reason is required (≥3 characters).")

    result = set_toggle(
        scope=scope,
        enabled=enabled,
        changed_by=actor_id,
        reason=reason,
        scheduled_for=scheduled_for,
    )


    # push to connected admins + subscribers in real time
    if not scheduled_for:
        try:
            from realtime_ws.toggle_ws import broadcast_toggle_change
            broadcast_toggle_change(
                scope=scope,
                enabled=enabled,
                reason=reason,
                changed_by=actor_id,
                previous_value=result.get("previous_value"),
            )
        except Exception as e:
            log.warning("Failed to broadcast toggle change: %s", e)



    # Secondary audit trail (defense in depth)
    write_audit(
        module="payment_toggle",
        action="toggled",
        entity_type="payment_toggle",
        entity_id=None,
        before_state={"scope": scope, "enabled": result["previous_value"]},
        after_state={
            "scope": scope,
            "enabled": result["new_value"],
            "scheduled_for": scheduled_for.isoformat() if scheduled_for else None,
            "reason": reason,
        },
        actor_id=ObjectId(actor_id),
    )

        # Notify admins (FR-136)
    notify_admins(
        template_code="payment_toggle.changed",
        payload={
            "scope": scope,
            "enabled": "ON" if enabled else "OFF",
            "actor_id": str(actor_id),
            "reason": reason,
            "scheduled_for": scheduled_for.isoformat() if scheduled_for else "immediate",
        },
        channels=("in_app", "email"),
    )
    return result


def get_logs(scope: str | None = None, limit: int = 100) -> list[dict]:
    docs = list_toggle_logs(scope=scope, limit=limit)
    for d in docs:
        if d.get("changed_by"):
            d["changed_by"] = str(d["changed_by"])
    return docs