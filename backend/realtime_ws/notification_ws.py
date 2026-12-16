"""
Real-time notification push over Socket.IO (SRS FR-134).

Clients subscribe with `notification:subscribe` after connecting.
Server pushes with `notification:new` when new notifications are queued.

Used by:
- jobs/notification_dispatcher.py  → push to user on delivery
- services/notification_service.py → push immediately when enqueued
"""

from __future__ import annotations

from flask_socketio import emit, join_room

from core.logger import get_logger
from realtime_ws.socket_manager import authenticate_socket, socketio

log = get_logger(__name__)


# ------------------------------------------------------------------
# Room naming
# ------------------------------------------------------------------
def user_room(user_id: str) -> str:
    """Deterministic room name for a user's notification channel."""
    return f"user:{user_id}"


# ------------------------------------------------------------------
# Client events
# ------------------------------------------------------------------
@socketio.on("notification:subscribe")
def on_subscribe(_data=None):
    """Client subscribes to their own notification stream."""
    user = authenticate_socket()
    if not user:
        return {"error": "unauthenticated"}

    join_room(user_room(user["user_id"]))
    emit("notification:subscribed", {"user_id": user["user_id"]})
    log.info("user=%s subscribed to notifications", user["user_id"])


@socketio.on("notification:unsubscribe")
def on_unsubscribe(_data=None):
    """Client leaves the notification stream."""
    user = authenticate_socket()
    if not user:
        return

    from flask_socketio import leave_room
    leave_room(user_room(user["user_id"]))
    emit("notification:unsubscribed", {"user_id": user["user_id"]})


# ------------------------------------------------------------------
# Server → client push (called from services/jobs)
# ------------------------------------------------------------------
def push_to_user(user_id: str, notification: dict) -> bool:
    """
    Push a notification to a specific user over Socket.IO.

    Args:
        user_id: recipient's user id (string or ObjectId)
        notification: the notification document (dict) from `notifications` collection

    Returns:
        True if the emit was attempted, False if it failed silently.
    """
    if not user_id or not notification:
        return False

    try:
        payload = {
            "id": str(notification.get("_id", "")),
            "template_code": notification.get("template_code", ""),
            "title": notification.get("title", ""),
            "body": notification.get("body", ""),
            "channel": notification.get("channel", "in_app"),
            "payload": notification.get("payload") or {},
            "created_at": _iso(notification.get("created_at")),
        }

        socketio.emit(
            "notification:new",
            payload,
            room=user_room(str(user_id)),
        )
        log.debug("notification pushed to user=%s", user_id)
        return True

    except Exception as e:
        # Never crash the caller — this is fire-and-forget
        log.warning("push_to_user failed for %s: %s", user_id, e)
        return False


def push_to_many(user_ids: list, notification: dict) -> int:
    """
    Broadcast the same notification to multiple users.
    Returns count of successful pushes.
    """
    sent = 0
    for uid in user_ids or []:
        if push_to_user(str(uid), notification):
            sent += 1
    return sent


# ------------------------------------------------------------------
# Helpers
# ------------------------------------------------------------------
def _iso(value) -> str | None:
    """Convert datetime → ISO string."""
    if not value:
        return None
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return str(value)