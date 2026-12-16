"""
SocketIO initialization + JWT auth for WebSocket handshake — SRS FR-21, FR-22.

Auth sources (checked in order):
  1. Socket.IO `auth` payload — `{ auth: { token: "..." } }`   (recommended)
  2. Query string               — `?token=...`
  3. Authorization header       — `Authorization: Bearer ...`   (fallback)
  4. Cookie                     — `access_token=...`            (browser fallback)

Room convention:
  Each connected user joins `user:<user_id>`. Notifications, toggle
  broadcasts, and any user-targeted emit use `room=f"user:{id}"`.
"""

from __future__ import annotations

from flask import request, session
from flask_socketio import SocketIO, join_room, emit

from core.logger import get_logger
from core.security import decode_token

log = get_logger(__name__)

# ------------------------------------------------------------------
# Singleton — imported by app.py, notification_service, consultation_ws
# ------------------------------------------------------------------
socketio = SocketIO(
    cors_allowed_origins="*",
    async_mode="threading",
    logger=False,
    engineio_logger=False,
    allow_upgrades=True, 
)


def init_socketio(app) -> None:
    """Bind SocketIO to the Flask app."""
    cors = app.config.get("CORS_ORIGINS", "*")
    socketio.init_app(
        app,
        cors_allowed_origins=cors,
        async_mode="threading",
        ping_interval=25,
        ping_timeout=60,
    )
    log.info("SocketIO initialized (cors=%s).", cors)


# ------------------------------------------------------------------
# Token extraction — 4 fallbacks
# ------------------------------------------------------------------
def _extract_token(auth_payload=None) -> str | None:
    """
    Try every reasonable place a client might stash the JWT.
    `auth_payload` is passed by the connect handler — Socket.IO sends the
    auth object there, NOT in the JSON body.
    """
    # 1) Socket.IO auth payload — { auth: { token: "..." } }
    if isinstance(auth_payload, dict):
        if auth_payload.get("token"):
            return str(auth_payload["token"])
        nested = auth_payload.get("auth")
        if isinstance(nested, dict) and nested.get("token"):
            return str(nested["token"])

    # 2) Query string — ?token=...
    qs_token = request.args.get("token")
    if qs_token:
        return qs_token

    # 3) Authorization header — Bearer <token>
    try:
        header = request.headers.get("Authorization", "")
        if header.lower().startswith("bearer "):
            return header.split(" ", 1)[1].strip()
    except Exception:
        pass

    # 4) Cookie — access_token=...
    try:
        cookie_token = request.cookies.get("access_token")
        if cookie_token:
            return cookie_token
    except Exception:
        pass

    return None


# ------------------------------------------------------------------
# Public: authenticate a WebSocket connection
# ------------------------------------------------------------------
def authenticate_socket(auth_payload=None) -> dict | None:
    """
    Verify the JWT on the current Socket.IO request.

    Returns:
        {"user_id": str, "roles": [...], "permissions": [...]} on success
        None on failure
    """
    token = _extract_token(auth_payload)
    if not token:
        log.debug("Socket auth: no token provided.")
        return None

    try:
        payload = decode_token(token, expected_type="access")
    except Exception as e:
        log.warning("Socket auth failed: %s", e)
        return None

    user_id = payload.get("sub")
    if not user_id:
        log.warning("Socket auth: token missing 'sub'.")
        return None

    return {
        "user_id":     str(user_id),
        "roles":       payload.get("roles") or [],
        "permissions": payload.get("permissions") or [],
    }


# ------------------------------------------------------------------
# Connect / Disconnect — the ONLY ones in the whole backend
# ------------------------------------------------------------------
@socketio.on("connect")
def _on_connect(auth=None):
    """
    Socket.IO handshake.

    On success:
      - Stores user_id in the socket session (for disconnect cleanup)
      - Joins the user to `user:<id>` room (notifications target this)
      - Acks with `connected`
    On failure:
      - Returns False → connection closed
    """
    user = authenticate_socket(auth)

    # eslint-style debug line — remove once verified
    log.info(
        "Socket connect auth=%r query=%s sid=%s",
        auth,
        dict(request.args),
        request.sid,
    )

    if not user:
        log.debug("Socket connect rejected.")
        return False

    # Persist identity on this socket's session so disconnect can find it
    session["user_id"] = user["user_id"]
    session["roles"]   = user["roles"]

    # Join the user room — notifications + toggle broadcasts hit this
    join_room(f"user:{user['user_id']}")

    log.info(
        "Socket connected user=%s sid=%s room=user:%s",
        user["user_id"],
        request.sid,
        user["user_id"],
    )

    emit("connected", {"user_id": user["user_id"], "roles": user["roles"]})
    return True


@socketio.on("disconnect")
def _on_disconnect():
    """
    Cleanup on disconnect:
      - Reads user_id from the socket session
      - Removes the user from any consultation presence sets
      - Broadcasts `consultation:left` to the consultation rooms
    """
    user_id = session.get("user_id")
    log.info("Socket disconnected sid=%s user=%s", request.sid, user_id)

    if not user_id:
        return

    # Best-effort consultation presence cleanup
    try:
        from realtime_ws.consultation_ws import (
            _rooms_for_user,
            _remove_participant,
            room_name,
        )
        for cid in _rooms_for_user(user_id):
            _remove_participant(cid, user_id)
            socketio.emit(
                "consultation:left",
                {"consultation_id": cid, "user_id": user_id},
                room=room_name(cid),
            )
    except Exception as e:
        log.warning("disconnect cleanup failed: %s", e)


# ------------------------------------------------------------------
# Subscription ack events (client-side subscribe handlers)
# ------------------------------------------------------------------
@socketio.on("notification:subscribe")
def _on_notif_subscribe():
    """Client asks to receive notification pushes — the room join already
    happened in connect, so we only need to ack."""
    emit("notification:subscribed", {"ok": True})


@socketio.on("toggle:subscribe")
def _on_toggle_subscribe():
    """Client asks to receive payment-toggle change pushes."""
    emit("toggle:subscribed", {"ok": True})


# ------------------------------------------------------------------
# Helper used by services (notification_service, toggle broadcast, etc.)
# ------------------------------------------------------------------
def emit_to_user(user_id: str, event: str, payload: dict) -> None:
    """
    Emit a Socket.IO event to a specific user's room.
    Never raises.
    """
    try:
        socketio.emit(event, payload, room=f"user:{str(user_id)}")
    except Exception as e:
        log.warning("emit_to_user failed (%s → %s): %s", user_id, event, e)