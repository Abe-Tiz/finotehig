"""Event service — SRS FR-137 → FR-139."""

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError, ConflictError, NotFoundError,
    PermissionDeniedError, ValidationError,
)
from core.feature_flags import SCOPE_GLOBAL, is_payments_enabled
from core.logger import get_logger
from models.event import (
    EVENT_MODES, EVENT_TYPES,
    create_event, find_event, list_events, set_status, update_event,
)
from models.event_certificate import issue_certificate, list_for_user as list_certs
from models.event_registration import (
    count_attendees, create_registration, find_registration,
    list_for_event, list_for_user, set_status as set_reg_status,
)
from core.database import get_collection
from core.collections import Collections
from services.notification_service import trigger_activity_notification
from datetime import datetime, timezone

log = get_logger(__name__)


def create(*, organizer_id: str, data: dict) -> dict:
    log.info("🚀 [SERVICE] Validating event types for data: %s", data)
    
    if data["event_type"] not in EVENT_TYPES:
        log.error("❌ [SERVICE] Invalid event_type: %s", data["event_type"])
        raise ValidationError("Invalid event_type.")
    if data["mode"] not in EVENT_MODES:
        log.error("❌ [SERVICE] Invalid mode: %s", data["mode"])
        raise ValidationError("Invalid mode.")

    try:
        e = create_event(
            title=data["title"], organizer_id=organizer_id,
            event_type=data["event_type"], mode=data["mode"],
            start_at=data["start_at"], end_at=data["end_at"],
            description=data.get("description"),
            venue=data.get("venue"), meeting_link=data.get("meeting_link"),
            capacity=data.get("capacity"),
            registration_deadline=data.get("registration_deadline"),
            price_minor=data.get("price_minor", 0),
            is_free=data.get("is_free", True),
        )
        log.info("✅ [SERVICE] Database insertion successful: %s", e["_id"])
    except Exception as db_err:
        log.exception("❌ [SERVICE] Database insertion failed")
        raise db_err

    write_audit(
        module="event", action="created",
        entity_type="event", entity_id=e["_id"],
        after_state={"title": e["title"], "type": e["event_type"]},
        actor_id=ObjectId(organizer_id),
    )
    return e

def publish(*, event_id: str, actor_id: str, roles: list[str]) -> dict:
    e = find_event(event_id)
    if not e:
        raise NotFoundError("Event not found.")
    if "admin" not in roles and str(e["organizer_id"]) != str(actor_id):
        raise PermissionDeniedError("Only the organizer can publish.")
    e = set_status(event_id, "published")
    write_audit(
        module="event", action="published",
        entity_type="event", entity_id=e["_id"],
        actor_id=ObjectId(actor_id),
    )
    return e


def update(*, event_id: str, updates: dict, actor_id: str, roles: list[str]) -> dict:
    e = find_event(event_id)
    if not e:
        raise NotFoundError("Event not found.")
    if "admin" not in roles and str(e["organizer_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    allowed = {
        "title", "description", "venue", "meeting_link",
        "start_at", "end_at", "capacity",
        "registration_deadline", "price_minor", "is_free",
    }
    filtered = {k: v for k, v in updates.items() if k in allowed}
    return update_event(event_id, filtered)


# def browse(*, event_type: str | None = None, from_dt=None, to_dt=None) -> list[dict]:
#     return list_events(status="published", event_type=event_type,
#                        from_dt=from_dt, to_dt=to_dt)




def browse(*, event_type: str | None = None, roles: list[str] = None, user_id: str = None, status: str = None) -> list[dict]:
    """
    Role-based event listing.
    - Admins: See all events (can filter by status).
    - Lawyers: See their own events (drafts, published, completed).
    - Customers: See ONLY published events.
    """
    
    if roles and "admin" in roles:
        events = list_events(event_type=event_type, status=status)
    elif roles and "lawyer" in roles and user_id:
        events = list_events(event_type=event_type, organizer_id=user_id, status=status)
    else:
        # Customers only see published events (completed events are hidden)
        events = list_events(status="published", event_type=event_type)

    # Calculate seat availability
    for e in events:
        e["_id"] = str(e["_id"])
        e["organizer_id"] = str(e["organizer_id"])
        registered = count_attendees(e["_id"])
        e["registered_count"] = registered
        if e.get("capacity"):
            e["available_seats"] = max(0, int(e["capacity"]) - registered)
        else:
            e["available_seats"] = "Unlimited"

    return events


def get_one(*, event_id: str, user_id: str | None = None) -> dict:
    e = find_event(event_id)
    if not e:
        raise NotFoundError("Event not found.")
    
    # 1. Calculate dynamic seat availability
    registered = count_attendees(event_id)
    e["registered_count"] = registered
    if e.get("capacity"):
        e["available_seats"] = max(0, int(e["capacity"]) - registered)
    else:
        e["available_seats"] = "Unlimited"

    # Check if the current user is registered
    if user_id:
        e["is_registered"] = bool(find_registration(event_id, user_id))
        
    # Privacy: Hide meeting link unless registered or organizer
    if e.get("meeting_link"):
        is_organizer = str(e["organizer_id"]) == str(user_id)
        is_registered = e.get("is_registered", False)
        if not is_organizer and not is_registered:
            e["meeting_link"] = "Register to see the meeting link."

    return e


def attendees(*, event_id: str, actor_id: str, roles: list[str]) -> list[dict]:
    e = find_event(event_id)
    if not e:
        raise NotFoundError("Event not found.")
    if "admin" not in roles and str(e["organizer_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    
    items = list_for_event(event_id)
    
    if not items:
        return []

    # 1. Safely extract all user_ids
    user_ids = []
    for it in items:
        uid = it.get("user_id")
        if uid:
            try:
                user_ids.append(ObjectId(str(uid)))
            except Exception:
                pass

    # 2. Fetch users from the USERS collection
    users_dict = {}
    if user_ids:
        users = get_collection(Collections.USERS).find(
            {"_id": {"$in": user_ids}}, 
            {"full_name": 1, "first_name": 1, "last_name": 1, "email": 1, "phone": 1}
        )
        # Create a map using the string version of the ID for easy lookup
        users_dict = {str(u["_id"]): u for u in users}

    # 3. Attach the data to the registration items
    for it in items:
        it["_id"] = str(it["_id"])
        it["event_id"] = str(it["event_id"])
        user_id_str = str(it["user_id"])
        it["user_id"] = user_id_str
        
        # Look up the user in our dictionary
        user_data = users_dict.get(user_id_str, {})
        
        # Extract name (fallback to first/last name if full_name is missing)
        name = user_data.get("full_name")
        if not name and (user_data.get("first_name") or user_data.get("last_name")):
            name = f"{user_data.get('first_name', '')} {user_data.get('last_name', '')}".strip()
            
        it["full_name"] = name or user_data.get("email") or f"User {user_id_str[-6:]}"
        it["email"] = user_data.get("email") or "No email"
        it["phone"] = user_data.get("phone") or "No phone"

    return items
 

def mark_attendance(*, event_id: str, user_id: str, actor_id: str, roles: list[str]) -> dict:
    e = find_event(event_id)
    if not e:
        raise NotFoundError("Event not found.")
    if "admin" not in roles and str(e["organizer_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    reg = find_registration(event_id, user_id)
    if not reg:
        raise NotFoundError("Registration not found.")
        
    updated = set_reg_status(str(reg["_id"]), "attended")

    # Issue Certificate
    cert_url = f"/api/v1/events/{event_id}/certificates/{user_id}.pdf"
    issue_certificate(event_id=event_id, user_id=user_id, certificate_url=cert_url)

    # ✅ Notify Attendee
    try:
        trigger_activity_notification(
            actor_id=actor_id,
            recipient_id=user_id,
            action="event_certificate_issued",
            entity_name=e["title"],
            extra_data={"event_title": e["title"]}
        )
    except Exception as err:
        log.error(f"Failed to send certificate notification: {err}")

    write_audit(module="event", action="attendance_marked", entity_type="event", entity_id=e["_id"], actor_id=ObjectId(actor_id))
    return updated

# ✅ Add this to get user's own registrations
def my_registrations(*, user_id: str) -> list[dict]:
    regs = list_for_user(user_id)
    for r in regs:
        r["_id"] = str(r["_id"])
        r["event_id"] = str(r["event_id"])
        # Fetch event details for the UI
        ev = find_event(r["event_id"])
        if ev:
            r["event_title"] = ev.get("title")
            r["start_at"] = ev.get("start_at")
            r["mode"] = ev.get("mode")
            r["meeting_link"] = ev.get("meeting_link")
    return regs

# def register(*, event_id: str, user_id: str) -> dict:
#     e = find_event(event_id)
#     if not e:
#         raise NotFoundError("Event not found.")
#     if e["status"] != "published":
#         raise BusinessRuleError("Event is not open for registration.")

#     if find_registration(event_id, user_id):
#         raise ConflictError("You are already registered.")

#     if e.get("capacity") and count_attendees(event_id) >= int(e["capacity"]):
#         raise BusinessRuleError("Event is full.")
def register(*, event_id: str, user_id: str) -> dict:
    e = find_event(event_id)
    if not e:
        raise NotFoundError("Event not found.")
    if e["status"] != "published":
        raise BusinessRuleError("Event is not open for registration.")

    if find_registration(event_id, user_id):
        raise ConflictError("You are already registered.")

    # 3. Strict Capacity Check
    if e.get("capacity"):
        current_count = count_attendees(event_id)
        if current_count >= int(e["capacity"]):
            raise BusinessRuleError("Event is full. No more seats available.")

        
    invoice_id = None
    if not e.get("is_free") and e.get("price_minor", 0) > 0:
        if is_payments_enabled(SCOPE_GLOBAL):
            from models.invoice import create_invoice
            inv = create_invoice(
                issuer_id=str(e["organizer_id"]),
                payer_id=user_id,
                reference_type="event",
                reference_id=event_id,
                line_items=[{
                    "description": f"Ticket: {e['title']}",
                    "qty": 1, "unit_price_minor": int(e["price_minor"]),
                    "total_minor": int(e["price_minor"]),
                }],
                currency="ETB",
            )
            invoice_id = inv["_id"]

    reg = create_registration(event_id=event_id, user_id=user_id, invoice_id=invoice_id)

    # ✅ Notify Organizer
    try:
        trigger_activity_notification(
            actor_id=user_id,
            recipient_id=str(e["organizer_id"]),
            action="event_registered", # Handled by default channels
            entity_name=e["title"],
            extra_data={"event_title": e["title"]}
        )
    except Exception as err:
        log.error(f"Failed to notify organizer: {err}")

    # ✅ Notify Attendee
    try:
        trigger_activity_notification(
            actor_id=user_id,
            recipient_id=user_id,
            action="event_registration_confirmed",
            entity_name=e["title"],
            extra_data={"event_title": e["title"]}
        )
    except Exception as err:
        log.error(f"Failed to send registration confirmation: {err}")

    write_audit(module="event", action="registered", entity_type="event", entity_id=e["_id"], actor_id=ObjectId(user_id))
    return {"registration": reg, "invoice_id": str(invoice_id) if invoice_id else None}


# def my_registrations(*, user_id: str) -> list[dict]:
#     regs = list_for_user(user_id)
#     for r in regs:
#         r["_id"] = str(r["_id"])
#         r["event_id"] = str(r["event_id"])
#         r["user_id"] = str(r["user_id"])
#     return regs


# def attendees(*, event_id: str, actor_id: str, roles: list[str]) -> list[dict]:
#     e = find_event(event_id)
#     if not e:
#         raise NotFoundError("Event not found.")
#     if "admin" not in roles and str(e["organizer_id"]) != str(actor_id):
#         raise PermissionDeniedError("Access denied.")
#     items = list_for_event(event_id)
#     for it in items:
#         it["_id"] = str(it["_id"])
#         it["event_id"] = str(it["event_id"])
#         it["user_id"] = str(it["user_id"])
#     return items


# def mark_attendance(*, event_id: str, user_id: str, actor_id: str, roles: list[str]) -> dict:
#     e = find_event(event_id)
#     if not e:
#         raise NotFoundError("Event not found.")
#     if "admin" not in roles and str(e["organizer_id"]) != str(actor_id):
#         raise PermissionDeniedError("Access denied.")
#     reg = find_registration(event_id, user_id)
#     if not reg:
#         raise NotFoundError("Registration not found.")
#     updated = set_reg_status(str(reg["_id"]), "attended")

#     cert_url = f"/api/v1/events/{event_id}/certificates/{user_id}.pdf"
#     issue_certificate(event_id=event_id, user_id=user_id, certificate_url=cert_url)

#     write_audit(
#         module="event", action="attendance_marked",
#         entity_type="event", entity_id=e["_id"],
#         actor_id=ObjectId(actor_id),
#     )
#     return updated


def my_certificates(*, user_id: str) -> list[dict]:
    items = list_certs(user_id)
    for it in items:
        it["_id"] = str(it["_id"])
        it["event_id"] = str(it["event_id"])
        it["user_id"] = str(it["user_id"])
    return items