"""
Consultation service — SRS §3.3.
"""

from datetime import datetime

from bson import ObjectId
from bson.errors import InvalidId

from core.audit import write_audit
from core.collections import Collections
from core.database import get_collection
from core.exceptions import (
    BusinessRuleError, NotFoundError, PermissionDeniedError,
)
from models.base import utcnow
from models.consultation import (
    create_consultation, find_consultation, list_consultations,
    update_consultation, add_message,
)
from models.consultation_message import messages_col, mark_all_read
from models.user import find_by_id

# ★ OMNICHANNEL TRIGGER
from services.notification_service import trigger_activity_notification
from services import case_service 

# ─────────────────────────── Internal helpers ───────────────────────────

def _audit_col():
    return get_collection(getattr(Collections, "AUDIT_LOGS", "audit_logs"))


def _is_customer(cons, actor_id):
    return str(cons.get("customer_id")) == str(actor_id)


def _is_lawyer(cons, actor_id):
    return str(cons.get("lawyer_id")) == str(actor_id)


def _require_participant(cons, actor_id, roles):
    roles = roles or []
    if "admin" in roles:
        return
    if _is_customer(cons, actor_id) or _is_lawyer(cons, actor_id):
        return
    raise PermissionDeniedError("Access denied.")


def _audit(*, action, entity_id, actor_id, before=None, after=None):
    write_audit(
        module="consultation",
        action=action,
        entity_type="consultation",
        entity_id=ObjectId(str(entity_id)),
        actor_id=ObjectId(str(actor_id)) if actor_id else None,
        before_state=before,
        after_state=after,
    )


def _emit_status_change(cons: dict) -> None:
    """Push `consultation:updated` to both parties' user rooms."""
    try:
        from realtime_ws.socket_manager import socketio

        def _iso(v):
            return v.isoformat() if hasattr(v, "isoformat") else v

        payload = {
            "consultation_id": str(cons["_id"]),
            "status": cons.get("status"),
            "started_at": _iso(cons.get("started_at")),
            "ended_at": _iso(cons.get("ended_at")),
        }
        for uid in (cons.get("customer_id"), cons.get("lawyer_id")):
            if uid:
                socketio.emit(
                    "consultation:updated", payload, room=f"user:{uid}"
                )
    except Exception as e:
        try:
            from core.logger import get_logger
            get_logger(__name__).warning(
                "consultation:updated emit failed: %s", e
            )
        except Exception:
            pass


# ─────────────────────────── Request ───────────────────────────

def request_consultation(*, customer_id, lawyer_id, mode, fee_minor=0, case_id=None, topic=None) -> dict:
    if not find_by_id(lawyer_id):
        raise NotFoundError("Lawyer not found.")

    # Verify Case Ownership (if linked)
    if case_id:
        from models.case import find_case
        case = find_case(case_id)
        if not case:
            raise NotFoundError("The selected case does not exist.")
        if str(case["customer_id"]) != str(customer_id):
            raise PermissionDeniedError("You cannot link a consultation to a case that does not belong to you.")
        if str(case["lawyer_id"]) != str(lawyer_id):
            raise BusinessRuleError("You can only link this consultation to a case handled by this lawyer.")
    else:
        # Auto-create a Case if none was provided
        new_case = case_service.create_new_case(
            title=f"Consultation: {topic[:30]}..." if topic else "Legal Consultation",
            description=f"Auto-generated workspace for {mode} consultation.",
            lawyer_id=lawyer_id,
            customer_id=customer_id,
            category_id=None,
            tags=["auto-generated", "consultation"],
            priority="medium",
            actor_id=customer_id
        )
        case_id = str(new_case["_id"])

    cons = create_consultation(
        customer_id=customer_id, lawyer_id=lawyer_id, mode=mode,
        fee_minor=fee_minor, case_id=case_id, topic=topic,
    )

    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    customer = find_by_id(customer_id)
    trigger_activity_notification(
        actor_id=customer_id,
        recipient_id=lawyer_id,
        action="consultation.requested",
        entity_name=topic or "New Consultation",
        extra_data={
            "consultation_number": cons["consultation_number"],
            "consultation_type": mode.capitalize(),
            "actor_name": customer.get("full_name", "A client") if customer else "A client"
        }
    )

    _audit(
        action="requested", entity_id=cons["_id"], actor_id=customer_id,
        after={"lawyer_id": str(lawyer_id), "mode": mode, "case_id": str(case_id), "fee_minor": fee_minor, "topic": topic},
    )
    return cons


def list_my_consultations(*, actor_id, roles, status=None, case_id=None):
    if "lawyer" in (roles or []):
        return list_consultations(lawyer_id=actor_id, status=status, case_id=case_id)
    return list_consultations(customer_id=actor_id, status=status, case_id=case_id)


def get_consultation(*, consultation_id, actor_id, roles):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    _require_participant(cons, actor_id, roles)
    return cons


# ─────────────────────────── Lifecycle ───────────────────────────

def respond_to_request(*, consultation_id, actor_id, roles, action):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    roles = roles or []
    if "lawyer" not in roles and "admin" not in roles:
        raise PermissionDeniedError("Only lawyers can accept/decline.")
    if "admin" not in roles and not _is_lawyer(cons, actor_id):
        raise PermissionDeniedError("Only the assigned lawyer can respond.")
    if cons["status"] != "requested":
        raise BusinessRuleError("Consultation is not in requested state.")

    status = "accepted" if action == "accept" else "declined"
    updated = update_consultation(consultation_id, {"status": status})

    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    trigger_activity_notification(
        actor_id=actor_id,
        recipient_id=cons["customer_id"],
        action=f"consultation.{status}",
        entity_name=cons.get("topic") or "Consultation",
        extra_data={
            "consultation_number": cons["consultation_number"],
            "consultation_type": cons.get("mode", "chat").capitalize(),
            "date": utcnow().strftime("%b %d, %Y"), # Can be updated if scheduled date exists
            "time": utcnow().strftime("%I:%M %p"),
            "reason": "Lawyer declined the request." if status == "declined" else ""
        }
    )

    _audit(
        action=status,
        entity_id=consultation_id,
        actor_id=actor_id,
        before={"status": "requested"},
        after={"status": status},
    )

    _emit_status_change(updated)

    try:
        from services import loyalty_service
        loyalty_service.earn(
            user_id=cons["lawyer_id"],
            role="lawyer",
            action="lawyer.consultation_completed",
            reference_type="consultation",
            reference_id=cons["_id"],
        )
    except Exception:
        pass

    return updated


def cancel_consultation(*, consultation_id, actor_id, roles, reason=None):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    _require_participant(cons, actor_id, roles)
    if cons["status"] not in ("requested", "accepted"):
        raise BusinessRuleError("Only requested or accepted consultations can be cancelled.")

    before_status = cons["status"]
    updates = {"status": "cancelled", "cancelled_by": ObjectId(str(actor_id))}
    if reason:
        updates["cancel_reason"] = str(reason).strip()
    updated = update_consultation(consultation_id, updates)

    _audit(
        action="cancelled",
        entity_id=consultation_id,
        actor_id=actor_id,
        before={"status": before_status},
        after={"status": "cancelled", **({"reason": reason} if reason else {})},
    )

    other_id = cons["customer_id"] if _is_lawyer(cons, actor_id) else cons["lawyer_id"]
    trigger_activity_notification(
        actor_id=actor_id,
        recipient_id=other_id,
        action="consultation.cancelled",
        entity_name=cons.get("topic") or "Consultation",
        extra_data={
            "consultation_number": cons["consultation_number"],
            "reason": reason or "Cancelled by participant",
        },
    )

    _emit_status_change(updated)
    return updated


def join_consultation(*, consultation_id, actor_id, roles):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    _require_participant(cons, actor_id, roles)
    if cons["status"] not in ("accepted", "in_progress"):
        raise BusinessRuleError("Cannot join this consultation.")

    if cons["status"] == "accepted":
        updated = update_consultation(consultation_id, {
            "status": "in_progress",
            "started_at": utcnow(),
        })
        _audit(
            action="joined",
            entity_id=consultation_id,
            actor_id=actor_id,
            before={"status": "accepted"},
            after={"status": "in_progress"},
        )
        _emit_status_change(updated)

    return find_consultation(consultation_id)


def complete_consultation(*, consultation_id, actor_id, roles):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    roles = roles or []
    if not (_is_lawyer(cons, actor_id) or "admin" in roles):
        raise PermissionDeniedError("Only the assigned lawyer can complete this consultation.")
    if cons["status"] not in ("accepted", "in_progress"):
        raise BusinessRuleError("Consultation is not active.")

    updated = update_consultation(consultation_id, {
        "status": "completed",
        "ended_at": utcnow(),
    })

    _audit(
        action="completed",
        entity_id=consultation_id,
        actor_id=actor_id,
        before={"status": cons["status"]},
        after={"status": "completed"},
    )

    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    trigger_activity_notification(
        actor_id=actor_id,
        recipient_id=cons["customer_id"],
        action="consultation.completed",
        entity_name=cons.get("topic") or "Consultation",
        extra_data={
            "consultation_number": cons["consultation_number"],
            "lawyer_name": find_by_id(cons["lawyer_id"]).get("full_name", "Lawyer")
        }
    )

    _emit_status_change(updated)

    try:
        from services import loyalty_service
        loyalty_service.earn(
            user_id=cons["lawyer_id"],
            role="lawyer",
            action="lawyer.consultation_completed",
            reference_type="consultation",
            reference_id=cons["_id"],
        )
    except Exception:
        pass

    return updated


def cancel_consultation(*, consultation_id, actor_id, roles, reason=None):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    _require_participant(cons, actor_id, roles)
    if cons["status"] not in ("requested", "accepted"):
        raise BusinessRuleError("Only requested or accepted consultations can be cancelled.")

    before_status = cons["status"]
    updates = {"status": "cancelled", "cancelled_by": ObjectId(str(actor_id))}
    if reason:
        updates["cancel_reason"] = str(reason).strip()
    updated = update_consultation(consultation_id, updates)

    _audit(
        action="cancelled",
        entity_id=consultation_id,
        actor_id=actor_id,
        before={"status": before_status},
        after={"status": "cancelled", **({"reason": reason} if reason else {})},
    )

    other_id = cons["customer_id"] if _is_lawyer(cons, actor_id) else cons["lawyer_id"]
    trigger_activity_notification(
        actor_id=actor_id,
        recipient_id=other_id,
        action="consultation.cancelled",
        entity_name=cons.get("topic") or "Consultation",
        extra_data={
            "consultation_number": cons["consultation_number"],
            "reason": reason or "Cancelled by participant",
        },
    )

    _emit_status_change(updated)
    return updated


# ─────────────────────────── History (paginated) ───────────────────────────

def list_messages(*, consultation_id, actor_id, roles, after=None, before=None, limit=50):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    _require_participant(cons, actor_id, roles)

    try:
        cid = ObjectId(str(consultation_id))
    except (InvalidId, TypeError):
        raise NotFoundError("Not found.")

    try:
        limit = min(max(int(limit), 1), 200)
    except (TypeError, ValueError):
        limit = 50

    query = {"consultation_id": cid}

    if before:
        try:
            query["created_at"] = {"$lt": datetime.fromisoformat(str(before))}
        except Exception:
            pass
    elif after:
        try:
            query["created_at"] = {"$gt": datetime.fromisoformat(str(after))}
        except Exception:
            pass

    if before:
        docs = list(messages_col().find(query).sort("created_at", -1).limit(limit))
        docs.reverse()
    else:
        docs = list(messages_col().find(query).sort("created_at", 1).limit(limit))

    return [_serialize_message(m) for m in docs]


def send_chat_message(*, consultation_id, sender_id, content=None, message_type="text", attachment_id=None):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    if str(sender_id) not in (str(cons.get("customer_id")), str(cons.get("lawyer_id"))):
        raise PermissionDeniedError("You are not part of this consultation.")
    if cons["status"] not in ("accepted", "in_progress"):
        raise BusinessRuleError("Consultation is not active.")
    # No mode check — chat works in chat, voice, and video sessions.

    text = (content or "").strip()
    if not text and not attachment_id:
        raise BusinessRuleError("Message cannot be empty.")

    from core.platform_config import integer as platform_int
    message_limit = platform_int("consultation_max_chat_messages", 5000, minimum=1, maximum=1_000_000)
    message_count = messages_col().count_documents({"consultation_id": ObjectId(str(consultation_id))})
    if message_count >= message_limit:
        raise BusinessRuleError(f"This consultation has reached its {message_limit}-message limit.")

    from models.consultation_message import create_message
    msg = create_message(
        consultation_id=consultation_id,
        sender_id=sender_id,
        content=text or None,
        message_type=message_type,
        attachment_id=attachment_id,
    )
    out = _serialize_message(msg)

    _audit(
        action="message_sent",
        entity_id=consultation_id,
        actor_id=sender_id,
        after={
            "message_id": out["id"],
            "message_type": message_type,
            "length": len(text),
            "has_attachment": bool(attachment_id),
            "transport": "rest",
            "mode": cons.get("mode"),
        },
    )
    return out


def mark_messages_read(*, consultation_id, actor_id, roles):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    _require_participant(cons, actor_id, roles)

    count = mark_all_read(consultation_id, actor_id)

    _audit(
        action="messages_read",
        entity_id=consultation_id,
        actor_id=actor_id,
        after={"count": count, "transport": "rest"},
    )
    return count


# ─────────────────────────── Audit trail (read) ───────────────────────────

def list_audit_trail(*, consultation_id, actor_id, roles, limit=200):
    cons = find_consultation(consultation_id)
    if not cons:
        raise NotFoundError("Not found.")
    _require_participant(cons, actor_id, roles)

    try:
        limit = min(max(int(limit), 1), 500)
    except (TypeError, ValueError):
        limit = 200

    try:
        cid = ObjectId(str(consultation_id))
    except (InvalidId, TypeError):
        raise NotFoundError("Not found.")

    q = {"entity_type": "consultation", "entity_id": cid}
    rows = []
    for doc in _audit_col().find(q).sort("created_at", -1).limit(limit):
        rows.append({
            "id": str(doc["_id"]),
            "module": doc.get("module"),
            "action": doc.get("action"),
            "actor_id": str(doc["actor_id"]) if doc.get("actor_id") else None,
            "before_state": doc.get("before_state") or {},
            "after_state": doc.get("after_state") or {},
            "created_at": (
                doc["created_at"].isoformat()
                if hasattr(doc.get("created_at"), "isoformat")
                else doc.get("created_at")
            ),
        })
    return rows


# ─────────────────────────── Serialization ───────────────────────────

def _serialize_message(m: dict) -> dict:
    return {
        "id": str(m["_id"]),
        "consultation_id": str(m.get("consultation_id", "")),
        "sender_id": str(m.get("sender_id", "")),
        "message_type": m.get("message_type", "text"),
        "content": m.get("content", ""),
        "attachment_id": str(m["attachment_id"]) if m.get("attachment_id") else None,
        "read_by": [str(u) for u in (m.get("read_by") or [])],
        "created_at": (
            m["created_at"].isoformat()
            if hasattr(m.get("created_at"), "isoformat")
            else m.get("created_at")
        ),
    }
