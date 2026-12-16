"""
Real-time payment toggle propagation over Socket.IO (SRS FR-83, FR-85, NFR-19).

Purpose:
- Push toggle state changes to connected admin clients in real time.
- Ensures admin UIs update within the NFR-19 5-second window when a toggle flips.
- Non-admin users can subscribe too, to reflect "Free (Pilot)" labels instantly.

Used by:
- services/feature_flag_service.py → after `set_toggle()` completes
- jobs/scheduled_toggle.py         → after a scheduled toggle applies
"""

from __future__ import annotations

from flask_socketio import emit, join_room

from core.logger import get_logger
from realtime_ws.socket_manager import authenticate_socket, socketio

log = get_logger(__name__)


# ------------------------------------------------------------------
# Room naming
# ------------------------------------------------------------------
def admin_room() -> str:
    """Single room for all admin clients."""
    return "admins"


def scope_room(scope: str) -> str:
    """Per-scope room so clients can subscribe selectively."""
    return f"toggle:{scope}"


# ------------------------------------------------------------------
# Client events
# ------------------------------------------------------------------
@socketio.on("toggle:subscribe")
def on_subscribe_toggle(_data=None):
    """
    Client subscribes to toggle updates.
    - Admins join the global `admins` room.
    - Any authenticated user can subscribe to specific scopes.
    """
    user = authenticate_socket()
    if not user:
        return {"error": "unauthenticated"}

    roles = user.get("roles") or []

    if "admin" in roles:
        join_room(admin_room())
        emit("toggle:subscribed", {"scope": "*", "as": "admin"})

    # Every authenticated user can listen to global toggle state
    join_room(scope_room("global"))
    emit("toggle:subscribed", {"scope": "global", "as": roles[0] if roles else "user"})

    log.debug("user=%s subscribed to toggle updates", user["user_id"])


@socketio.on("toggle:unsubscribe")
def on_unsubscribe_toggle(data=None):
    """Client leaves the toggle stream."""
    user = authenticate_socket()
    if not user:
        return

    from flask_socketio import leave_room

    scope = (data or {}).get("scope")
    if scope:
        leave_room(scope_room(scope))
    else:
        leave_room(admin_room())
        leave_room(scope_room("global"))

    emit("toggle:unsubscribed", {"scope": scope or "*"})


# ------------------------------------------------------------------
# Server → client push
# ------------------------------------------------------------------
def broadcast_toggle_change(
    *,
    scope: str,
    enabled: bool,
    reason: str,
    changed_by: str | None = None,
    previous_value: bool | None = None,
) -> bool:
    """
    Broadcast a toggle change to all subscribed clients.

    Called after `set_toggle()` successfully updates the DB.

    Args:
        scope: "global" | "consultation" | "appointment" | "case_service"
        enabled: new value
        reason: reason from the toggle change
        changed_by: user id of the admin
        previous_value: previous boolean (for UI diffing)

    Returns:
        True if broadcast attempted, False on error.
    """
    try:
        payload = {
            "scope": scope,
            "enabled": bool(enabled),
            "previous_value": previous_value,
            "reason": reason,
            "changed_by": str(changed_by) if changed_by else None,
            "pilot_mode": not bool(enabled) if scope == "global" else None,
        }

        # 1. Admins always get every toggle change
        socketio.emit("toggle:changed", payload, room=admin_room())

        # 2. Scope subscribers get scope-specific changes
        socketio.emit("toggle:changed", payload, room=scope_room(scope))

        # 3. Global subscribers get everything
        if scope != "global":
            socketio.emit("toggle:changed", payload, room=scope_room("global"))

        log.info(
            "Broadcast toggle change: scope=%s enabled=%s by=%s",
            scope, enabled, changed_by,
        )
        return True

    except Exception as e:
        # Fire-and-forget — never crash the caller
        log.warning("broadcast_toggle_change failed: %s", e)
        return False