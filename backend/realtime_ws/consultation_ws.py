"""
Real-time consultation channel — SRS FR-21, FR-22.
Presence tracked in Redis for multi-node scaling.

Every socket event writes an audit row via core.audit.write_audit.

IMPORTANT: connect / disconnect handlers live in socket_manager.
Identity for events comes from session (set by _on_connect).
"""

from __future__ import annotations

from bson import ObjectId
from flask import session
from flask_socketio import emit, join_room, leave_room

from core.audit import write_audit
from core.cache import get_redis
from core.logger import get_logger
from models.consultation import find_consultation
from models.consultation_message import create_message, mark_all_read
from realtime_ws.socket_manager import socketio

log = get_logger(__name__)


# ------------------------------------------------------------------
# Identity (from the socket session, set by socket_manager._on_connect)
# ------------------------------------------------------------------
def _current_user() -> dict | None:
    user_id = session.get("user_id")
    if not user_id:
        return None
    return {"user_id": user_id, "roles": session.get("roles", []) or []}


# ------------------------------------------------------------------
# Audit helper
# ------------------------------------------------------------------
def _audit_socket(*, action, consultation_id, actor_id, before=None, after=None):
    try:
        write_audit(
            module="consultation",
            action=action,
            entity_type="consultation",
            entity_id=ObjectId(str(consultation_id)),
            actor_id=ObjectId(str(actor_id)) if actor_id else None,
            before_state=before,
            after_state=after,
        )
    except Exception as e:
        log.warning("audit write failed (%s): %s", action, e)


# ------------------------------------------------------------------
# Presence — Redis-backed
# ------------------------------------------------------------------
PRESENCE_KEY = "catchy:consultation:presence:{cid}"
PRESENCE_TTL = 60 * 60 * 4


def room_name(consultation_id: str) -> str:
    return f"consultation:{consultation_id}"


def _presence_key(consultation_id: str) -> str:
    return PRESENCE_KEY.format(cid=consultation_id)


def _add_participant(consultation_id: str, user_id: str) -> None:
    r = get_redis()
    if not r:
        return
    key = _presence_key(consultation_id)
    r.sadd(key, user_id)
    r.expire(key, PRESENCE_TTL)


def _remove_participant(consultation_id: str, user_id: str) -> None:
    r = get_redis()
    if not r:
        return
    key = _presence_key(consultation_id)
    r.srem(key, user_id)
    if r.scard(key) == 0:
        r.delete(key)


def _participants(consultation_id: str) -> list[str]:
    r = get_redis()
    if not r:
        return []
    return [
        m.decode() if isinstance(m, bytes) else m
        for m in r.smembers(_presence_key(consultation_id))
    ]


def _rooms_for_user(user_id: str) -> list[str]:
    r = get_redis()
    if not r:
        return []
    pattern = PRESENCE_KEY.format(cid="*")
    cids: list[str] = []
    for key in r.scan_iter(match=pattern, count=100):
        key_str = key.decode() if isinstance(key, bytes) else key
        cid = key_str.rsplit(":", 1)[-1]
        if r.sismember(key_str, user_id):
            cids.append(cid)
    return cids


# ------------------------------------------------------------------
# Helpers
# ------------------------------------------------------------------
def _authorize(user: dict, consultation: dict) -> bool:
    if not user:
        return False
    if "admin" in (user.get("roles") or []):
        return True
    return user["user_id"] in (
        str(consultation.get("lawyer_id")),
        str(consultation.get("customer_id")),
    )


def _err(code: str, message: str):
    emit("error", {"code": code, "message": message})


# ------------------------------------------------------------------
# Join / Leave
# ------------------------------------------------------------------
@socketio.on("consultation:join")
def on_join(data):
    user = _current_user()
    if not user:
        return _err("unauthenticated", "Auth required.")

    cid = (data or {}).get("consultation_id")
    if not cid:
        return _err("validation_error", "consultation_id is required.")

    c = find_consultation(cid)
    if not c:
        return _err("not_found", "Consultation not found.")
    if not _authorize(user, c):
        return _err("permission_denied", "Not a participant.")

    join_room(room_name(cid))
    _add_participant(cid, user["user_id"])

    _audit_socket(action="socket_joined", consultation_id=cid, actor_id=user["user_id"])

    emit(
        "consultation:joined",
        {"consultation_id": cid, "participants": _participants(cid)},
        room=room_name(cid),
    )
    log.info("user=%s joined consultation=%s", user["user_id"], cid)


@socketio.on("consultation:leave")
def on_leave(data):
    user = _current_user()
    if not user:
        return
    cid = (data or {}).get("consultation_id")
    if not cid:
        return

    leave_room(room_name(cid))
    _remove_participant(cid, user["user_id"])

    _audit_socket(action="socket_left", consultation_id=cid, actor_id=user["user_id"])

    emit(
        "consultation:left",
        {"consultation_id": cid, "user_id": user["user_id"]},
        room=room_name(cid),
    )




@socketio.on("chat:send")
def on_chat_send(data):
    user = _current_user()
    if not user:
        return _err("unauthenticated", "Auth required.")

    cid = (data or {}).get("consultation_id")
    content = (data or {}).get("content")
    mtype = (data or {}).get("message_type", "text")
    attachment_id = (data or {}).get("attachment_id")

    if not cid or (not content and not attachment_id):
        return _err("validation_error", "consultation_id + content/attachment required.")

    c = find_consultation(cid)
    if not c:
        return _err("not_found", "Consultation not found.")
    if not _authorize(user, c):
        return _err("permission_denied", "Not a participant.")
    # NOTE: chat is allowed in ALL modes (chat / voice / video).
    # In-call chat is a first-class feature — do NOT gate on c["mode"].
    if c.get("status") in ("completed", "cancelled", "declined"):
        return _err("business_rule", f"Cannot send in status {c.get('status')}.")

    msg = create_message(
        consultation_id=cid,
        sender_id=user["user_id"],
        message_type=mtype,
        content=content,
        attachment_id=attachment_id,
    )

    payload = _serialize_message(msg)
    emit("chat:new", payload, room=room_name(cid))

    _audit_socket(
        action="message_sent",
        consultation_id=cid,
        actor_id=user["user_id"],
        after={
            "message_id": payload["id"],
            "message_type": mtype,
            "length": len(content or ""),
            "transport": "socket",
            "mode": c.get("mode"),
        },
    )

    
@socketio.on("chat:typing")
def on_chat_typing(data):
    user = _current_user()
    if not user:
        return
    cid = (data or {}).get("consultation_id")
    if not cid:
        return
    emit(
        "chat:typing",
        {
            "consultation_id": cid,
            "user_id": user["user_id"],
            "typing": bool((data or {}).get("typing")),
        },
        room=room_name(cid),
        include_self=False,
    )


@socketio.on("chat:read")
def on_chat_read(data):
    user = _current_user()
    if not user:
        return
    cid = (data or {}).get("consultation_id")
    if not cid:
        return
    count = mark_all_read(cid, user["user_id"])

    _audit_socket(
        action="messages_read",
        consultation_id=cid,
        actor_id=user["user_id"],
        after={"count": count, "transport": "socket"},
    )

    emit(
        "chat:read",
        {"consultation_id": cid, "reader_id": user["user_id"], "count": count},
        room=room_name(cid),
    )


# ------------------------------------------------------------------
# WebRTC signaling
# ------------------------------------------------------------------
@socketio.on("rtc:offer")
def on_rtc_offer(data):
    user = _current_user()
    if not user:
        return _err("unauthenticated", "Auth required.")
    cid = (data or {}).get("consultation_id")
    c = find_consultation(cid) if cid else None
    if not c:
        return _err("not_found", "Consultation not found.")
    if not _authorize(user, c):
        return _err("permission_denied", "Not a participant.")
    if c.get("mode") not in ("voice", "video"):
        return _err("business_rule", "This consultation is not voice/video mode.")

    emit(
        "rtc:offer",
        {"from": user["user_id"], "sdp": (data or {}).get("sdp")},
        room=room_name(cid),
        include_self=False,
    )

    _audit_socket(
        action="rtc_offer_sent",
        consultation_id=cid,
        actor_id=user["user_id"],
        after={"mode": c.get("mode")},
    )


@socketio.on("rtc:answer")
def on_rtc_answer(data):
    user = _current_user()
    if not user:
        return
    cid = (data or {}).get("consultation_id")
    if not cid:
        return
    emit(
        "rtc:answer",
        {"from": user["user_id"], "sdp": (data or {}).get("sdp")},
        room=room_name(cid),
        include_self=False,
    )
    _audit_socket(
        action="rtc_answer_sent",
        consultation_id=cid,
        actor_id=user["user_id"],
    )

# ── Screen share signalling ──────────────────────────────────────
@socketio.on("rtc:screen_started")
def on_rtc_screen_started(data):
    user = _current_user()
    if not user:
        return
    cid = (data or {}).get("consultation_id")
    if not cid:
        return
    emit(
        "rtc:screen_started",
        {"from": user["user_id"]},
        room=room_name(cid),
        include_self=False,
    )
    _audit_socket(
        action="rtc_screen_share_started",
        consultation_id=cid,
        actor_id=user["user_id"],
    )


@socketio.on("rtc:screen_stopped")
def on_rtc_screen_stopped(data):
    user = _current_user()
    if not user:
        return
    cid = (data or {}).get("consultation_id")
    if not cid:
        return
    emit(
        "rtc:screen_stopped",
        {"from": user["user_id"]},
        room=room_name(cid),
        include_self=False,
    )
    _audit_socket(
        action="rtc_screen_share_stopped",
        consultation_id=cid,
        actor_id=user["user_id"],
    )

@socketio.on("rtc:ice")
def on_rtc_ice(data):
    # Do NOT audit per candidate — dozens per call.
    user = _current_user()
    if not user:
        return
    cid = (data or {}).get("consultation_id")
    if not cid:
        return
    emit(
        "rtc:ice",
        {"from": user["user_id"], "candidate": (data or {}).get("candidate")},
        room=room_name(cid),
        include_self=False,
    )


@socketio.on("rtc:bye")
def on_rtc_bye(data):
    user = _current_user()
    if not user:
        return
    cid = (data or {}).get("consultation_id")
    if not cid:
        return
    emit(
        "rtc:bye",
        {"from": user["user_id"]},
        room=room_name(cid),
        include_self=False,
    )
    _audit_socket(
        action="rtc_session_ended",
        consultation_id=cid,
        actor_id=user["user_id"],
    )


# ------------------------------------------------------------------
# Serialization
# ------------------------------------------------------------------
def _serialize_message(msg: dict) -> dict:
    return {
        "id": str(msg["_id"]),
        "consultation_id": str(msg["consultation_id"]),
        "sender_id": str(msg["sender_id"]),
        "message_type": msg["message_type"],
        "content": msg.get("content"),
        "attachment_id": str(msg["attachment_id"]) if msg.get("attachment_id") else None,
        "read_by": [str(u) for u in (msg.get("read_by") or [])],
        "created_at": msg["created_at"].isoformat() if msg.get("created_at") else None,
    }