"""
Notification dispatcher — SRS FR-25, FR-57, FR-134, FR-135, FR-136.

Public API (called by other services):
    notify(user_id, template_code, payload, language="en", channels=None)
    notify_many(user_ids, template_code, payload, ...)
    notify_admins(template_code, payload, ...)
    trigger_activity_notification(actor_id, recipient_id, action, entity_name, ...)

The service:
    1) looks up template per channel × language
    2) renders with `str.format(**payload)` (with safe missing-var fallback)
    3) persists one Notification per channel (queued)
    4) pushes `in_app` items via SocketIO immediately (real-time)
    5) leaves email/sms/telegram in `queued` for Celery delivery
    6) logs the dispatch to audit trail
"""

from __future__ import annotations
from typing import Iterable
from bson import ObjectId

from core.audit import write_audit
from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from models.notification import (
    CHANNELS,
    create_notification,
    list_for_user,
    mark_read,
    mark_all_read,
    count_unread,
)
from models.notification_template import find_template
from models.user import find_by_id

log = get_logger(__name__)

DEFAULT_CHANNELS = ("in_app",)

# ═══════════════════════════════════════════════════════════════
# ★ SMS WHITELIST
# Only templates in this list are allowed to be sent via SMS.
# ═══════════════════════════════════════════════════════════════
SMS_ALLOWED_TEMPLATES = {
    # 1. Authentication & Verification
    "auth.otp",
    "auth.login_otp",
    "auth.password_reset",
    "auth.welcome",
    "activity.kyc_submitted",
    "activity.kyc_approved",
    "activity.kyc_rejected",
    "activity.credential_approved",
    "activity.credential_rejected",

    # 2. Payments & Finance
    "invoice.created",
    "payment.success",
    "payment.failed",
    "wallet.credited",
    "wallet.debited",
    "withdrawal.requested",
    "withdrawal.approved",
    "withdrawal.rejected",
    "refund.requested",
    "refund.approved",

    # 3. Cases
    "activity.case_created",
    "activity.case_status_changed",
    "activity.case_updated",
    "activity.case_note_added",

    # 4. Appointments
    "activity.appointment.booked",
    "activity.appointment.rescheduled",
    "activity.appointment.cancelled",
    "activity.appointment.accepted",
    "activity.appointment.completed",
    "activity.appointment.no_show",
    "activity.appointment.extension_requested",
    "activity.appointment.extension_responded",

    # 5. Account Status Updates (NEW)
    "activity.user_activated",
    "activity.user_suspended",

    # Events
    # "event.registration_confirmed",
    # "event.certificate_issued",
    # "event.cancelled",
}

# ------------------------------------------------------------------
# Template rendering
# ------------------------------------------------------------------
def _render(template_body: str, payload: dict) -> str:
    """Safe format — missing keys become empty string."""
    class _SafeDict(dict):
        def __missing__(self, key):
            return ""
    try:
        return template_body.format_map(_SafeDict(**payload))
    except Exception as e:  # pragma: no cover
        log.warning("Template render failed: %s", e)
        return template_body


def _pick_language(user_id, default: str = "en") -> str:
    user = find_by_id(user_id)
    if not user:
        return default
    lang = user.get("preferred_language") or default
    return lang if lang in ("en", "am") else default


# ------------------------------------------------------------------
# Core dispatch
# ------------------------------------------------------------------
def notify(
    *,
    user_id,
    template_code: str,
    payload: dict | None = None,
    language: str | None = None,
    channels: Iterable[str] | None = None,
) -> list[dict]:
    """
    Queue + (for in_app) push a notification.
    Returns the list of persisted notification docs.
    """
    payload = payload or {}
    lang = language or _pick_language(user_id)
    chans = list(channels or DEFAULT_CHANNELS)
    
    # ★ ENFORCE SMS WHITELIST
    if "sms" in chans and template_code not in SMS_ALLOWED_TEMPLATES:
        chans.remove("sms")
        log.info("SMS suppressed for template '%s' (not in allowed list).", template_code)

    created: list[dict] = []

    for channel in chans:
        if channel not in CHANNELS:
            log.warning("Skipping unknown channel: %s", channel)
            continue

        tpl = find_template(code=template_code, channel=channel, language=lang)
        if not tpl:
            # Fallback to English
            tpl = find_template(code=template_code, channel=channel, language="en")
        if not tpl:
            log.warning("Template not found: code=%s channel=%s lang=%s",
                        template_code, channel, lang)
            continue

        title = _render(tpl.get("subject") or template_code, payload)
        body = _render(tpl.get("body") or "", payload)

        doc = create_notification(
            recipient_id=user_id,
            template_code=template_code,
            title=title,
            body=body,
            channel=channel,
            payload=payload,
        )
        created.append(doc)

        # Real-time push for in_app
        if channel == "in_app":
            _push_in_app(doc)

    if created:
        write_audit(
            module="notification",
            action="queued",
            entity_type="user",
            entity_id=ObjectId(str(user_id)),
            after_state={
                "template_code": template_code,
                "channels": [c["channel"] for c in created],
                "count": len(created),
            },
            actor_id=None,
        )
    return created


def notify_many(
    *,
    user_ids: Iterable[str],
    template_code: str,
    payload: dict | None = None,
    language: str | None = None,
    channels: Iterable[str] | None = None,
) -> int:
    """Sends a notification to multiple users and returns the total count created."""
    total = 0
    for uid in user_ids:
        total += len(notify(
            user_id=uid,
            template_code=template_code,
            payload=payload,
            language=language,
            channels=channels,
        ))
    return total


def notify_admins(
    *,
    template_code: str,
    payload: dict | None = None,
    channels: Iterable[str] | None = None,
) -> int:
    """Fan out to all users with user_type='admin' or 'support'."""
    users = get_collection(Collections.USERS)
    ids = [
        str(u["_id"])
        for u in users.find(
            {"user_type": {"$in": ["admin", "support"]}, "deleted_at": None, "status": "active"},
            {"_id": 1},
        )
    ]
    return notify_many(
        user_ids=ids,
        template_code=template_code,
        payload=payload,
        channels=channels,
    )


# ------------------------------------------------------------------
# Centralized Activity Trigger for Omnichannel Automation
# ------------------------------------------------------------------
def trigger_activity_notification(
    *,
    actor_id,
    recipient_id,
    action: str,
    entity_name: str,
    extra_data: dict | None = None,
    channels: list[str] | None = None
) -> list[dict]:
    """
    Call this from any route (POST, PATCH, DELETE) to dispatch notifications.
    Defaults to In-App, Email, and Telegram.
    """
    # 1. Fetch the actor's name dynamically
    actor = get_collection(Collections.USERS).find_one({"_id": ObjectId(str(actor_id))})
    actor_name = actor.get("full_name", "Someone") if actor else "System"

    # 2. Build the dynamic payload for the templates
    payload = {
        "actor_name": actor_name,
        "entity_name": entity_name,
        "action": action.replace("_", " ").capitalize(),
        **(extra_data or {})
    }

    # 3. Dispatch across channels (default: In-App, Email, Telegram, SMS)
    if channels is None:
        from core.platform_config import value as platform_setting
        configured = platform_setting("notify_channels", ["in_app", "email", "telegram", "sms"])
        channels = configured if isinstance(configured, list) else ["in_app", "email", "telegram", "sms"]

    return notify(
        user_id=recipient_id,
        template_code=f"activity.{action}", # e.g., "activity.case_created"
        payload=payload,
        channels=channels
    )


# ------------------------------------------------------------------
# In-app real-time push
# ------------------------------------------------------------------
def _push_in_app(doc: dict) -> None:
    """
    Emit a notification:new event to the recipient's Socket.IO room.
    Best-effort — never raises.
    """
    try:
        from realtime_ws.socket_manager import socketio
        recipient_id = str(doc.get("recipient_id"))

        payload = {
            "_id":           str(doc.get("_id")),
            "id":            str(doc.get("_id")),   # support both field names
            "template_code": doc.get("template_code"),
            "title":         doc.get("title"),
            "body":          doc.get("body"),
            "payload":       doc.get("payload") or {},
            "channel":       doc.get("channel") or "in_app",
            "status":        doc.get("status") or "sent",
            "read_at":       doc.get("read_at"),
            "created_at":    doc["created_at"].isoformat()
                             if hasattr(doc.get("created_at"), "isoformat")
                             else doc.get("created_at"),
        }

        socketio.emit(
            "notification:new",
            payload,
            room=f"user:{recipient_id}",
        )
        log.info(
            "notification emitted → room=user:%s template=%s",
            recipient_id, doc.get("template_code"),
        )
    except Exception as e:
        log.warning("in_app push failed: %s", e)

# ------------------------------------------------------------------
# Inbox API (used by routes)
# ------------------------------------------------------------------
def get_inbox(
    *,
    user_id,
    status: str | None = None,
    channel: str | None = None,
    unread_only: bool = False,
    limit: int = 50,
) -> list[dict]:
    docs = list_for_user(
        user_id=user_id,
        status=status,
        channel=channel,
        unread_only=unread_only,
        limit=limit,
    )
    for d in docs:
        d["_id"] = str(d["_id"])
        d["recipient_id"] = str(d["recipient_id"])
        if d.get("created_at"):
            d["created_at"] = d["created_at"].isoformat()
        if d.get("sent_at"):
            d["sent_at"] = d["sent_at"].isoformat()
        if d.get("read_at"):
            d["read_at"] = d["read_at"].isoformat()
    return docs


def get_unread_count(user_id) -> int:
    return count_unread(user_id)


def read_one(notification_id, user_id) -> bool:
    return mark_read(notification_id, user_id)


def read_all(user_id) -> int:
    return mark_all_read(user_id)


# ==================================================================
# BACKWARD-COMPATIBLE WRAPPERS
# ==================================================================
def enqueue(
    *,
    recipient_id,
    template_code: str,
    title: str,
    body: str,
    payload: dict | None = None,
    channel: str = "in_app",
) -> dict:
    """
    Legacy-compatible single-notification entry point.
    """
    from core.collections import Collections as _C
    from core.database import get_collection as _gc
    from models.base import new_object_id as _new_id, utcnow as _utcnow

    # ★ ENFORCE SMS WHITELIST FOR LEGACY ENQUEUE
    if channel == "sms" and template_code not in SMS_ALLOWED_TEMPLATES:
        log.warning("SMS blocked via enqueue for template '%s' (not in allowed list).", template_code)
        return {}

    # Try to render via template first (preferred path)
    lang = _pick_language(recipient_id)
    tpl = find_template(code=template_code, channel=channel, language=lang)
    if not tpl:
        tpl = find_template(code=template_code, channel=channel, language="en")

    if tpl:
        # Delegate to the template-based path
        results = notify(
            user_id=recipient_id,
            template_code=template_code,
            payload=payload or {},
            channels=[channel],
        )
        return results[0] if results else {}

    # No template — persist the raw title/body directly
    log.debug("enqueue fallback (no template): %s/%s", template_code, channel)

    notifications_col = _gc(_C.NOTIFICATIONS)
    now = _utcnow()
    doc = {
        "_id": _new_id(),
        "recipient_id": ObjectId(str(recipient_id)),
        "channel": channel,
        "template_code": template_code,
        "title": title,
        "body": body,
        "payload": payload or {},
        "status": "queued",
        "sent_at": None,
        "read_at": None,
        "failure_reason": None,
        "provider_ref": None,
        "created_at": now,
    }
    notifications_col.insert_one(doc)

    # Immediate in-app push + mark sent
    if channel == "in_app":
        _push_in_app(doc)
        notifications_col.update_one(
            {"_id": doc["_id"]},
            {"$set": {"status": "sent", "sent_at": now}},
        )
        doc["status"] = "sent"
        doc["sent_at"] = now

    return doc


def enqueue_many(notifications: list[dict]) -> int:
    """
    Legacy-compatible bulk enqueue.
    """
    if not notifications:
        return 0

    count = 0
    for n in notifications:
        if not n.get("recipient_id"):
            continue
        try:
            doc = enqueue(
                recipient_id=n["recipient_id"],
                template_code=n["template_code"],
                title=n.get("title", ""),
                body=n.get("body", ""),
                payload=n.get("payload") or {},
                channel=n.get("channel", "in_app"),
            )
            if doc:
                count += 1
        except Exception as e:
            log.exception("enqueue_many item failed: %s", e)

    return count


