"""
Appointment service — SRS §3.2 (FR-10 → FR-18).
"""

from __future__ import annotations

from datetime import datetime, timezone, timedelta

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError,
    ConflictError,
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from core.feature_flags import SCOPE_APPOINTMENT, is_payments_enabled
from core.logger import get_logger
from models.appointment import (
    APPOINTMENT_STATUSES,
    APPOINTMENT_TYPES,
    cancel_appointment,
    confirm_appointment,
    create_appointment,
    find_appointment,
    find_conflicting,
    list_appointments,
    update_appointment,
    request_extension,
    respond_to_extension,
)
from models.availability_slot import (
    create_slot,
    delete_slot,
    list_slots,
    update_slot,
)
from models.user import find_by_id
from core.collections import Collections
from core.database import get_collection

# ★ OMNICHANNEL TRIGGER
from services.notification_service import trigger_activity_notification
from services import case_service 

log = get_logger(__name__)


def _int_platform_setting(key: str, default: int) -> int:
    try:
        from models.setting import get_setting
        value = get_setting(key, default)
        return value if isinstance(value, int) and not isinstance(value, bool) and value >= 0 else default
    except Exception:
        return default


from datetime import datetime, timezone

def utcnow() -> datetime:
    return datetime.now(timezone.utc)


# ==================================================================
# Availability — FR-10
# ==================================================================
def set_availability(*, lawyer_id: str, slots: list[dict]) -> list[dict]:
    """Replace lawyer's weekly availability with the provided list."""
    from models.availability_slot import slots_col
    
    # Check for overlaps WITHIN the submitted list
    for i in range(len(slots)):
        for j in range(i + 1, len(slots)):
            s1, s2 = slots[i], slots[j]
            if int(s1["day_of_week"]) == int(s2["day_of_week"]):
                if s1["start_time"] < s2["end_time"] and s1["end_time"] > s2["start_time"]:
                    day_name = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][int(s1["day_of_week"])]
                    raise ValidationError(
                        f"Slots overlap on {day_name}: "
                        f"{s1['start_time']}-{s1['end_time']} and {s2['start_time']}-{s2['end_time']}"
                    )

    slots_col().delete_many({"lawyer_id": ObjectId(str(lawyer_id))})

    created = []
    for s in slots:
        created.append(
            create_slot(
                lawyer_id=lawyer_id,
                day_of_week=int(s["day_of_week"]),
                start_time=s["start_time"],
                end_time=s["end_time"],
                slot_duration_min=int(s.get("slot_duration_min", 30)),
                appointment_type=s.get("appointment_type", "in_person"),
            )
        )
    write_audit(
        module="appointment",
        action="availability_updated",
        entity_type="lawyer",
        entity_id=ObjectId(lawyer_id),
        after_state={"slots_count": len(created)},
        actor_id=ObjectId(lawyer_id),
    )
    return created


def get_availability(lawyer_id: str) -> list[dict]:
    return list_slots(lawyer_id, active_only=True)


def add_slot(*, lawyer_id: str, slot_data: dict) -> dict:
    new_day = int(slot_data["day_of_week"])
    new_start = slot_data["start_time"]
    new_end = slot_data["end_time"]
    
    existing_slots = list_slots(lawyer_id, active_only=True)
    
    for s in existing_slots:
        if int(s["day_of_week"]) == new_day:
            if new_start < s["end_time"] and new_end > s["start_time"]:
                day_name = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new_day]
                raise ValidationError(
                    f"This overlaps with an existing slot on {day_name} "
                    f"({s['start_time']} - {s['end_time']})."
                )
                
    return create_slot(lawyer_id=lawyer_id, **slot_data)


def edit_slot(*, slot_id: str, updates: dict) -> dict:
    slot = update_slot(slot_id, updates)
    if not slot:
        raise NotFoundError("Slot not found.")
    return slot


def remove_slot(*, slot_id: str) -> None:
    delete_slot(slot_id)


# ==================================================================
# Booking — FR-11 → FR-14, FR-16 → FR-18
# ==================================================================
def book_appointment(
    *,
    customer_id: str,
    lawyer_id: str,
    appointment_type: str,
    scheduled_start: datetime,
    duration_min: int = 30,
    case_id: str | None = None,
    location: dict | None = None,
    meeting_link: str | None = None,
    reason: str | None = None,
) -> dict:
    if appointment_type not in APPOINTMENT_TYPES:
        raise ValidationError(f"appointment_type must be one of {APPOINTMENT_TYPES}")
    if find_by_id(lawyer_id) is None:
        raise NotFoundError("Lawyer not found.")

    scheduled_start = _parse_datetime(scheduled_start)
    scheduled_end = scheduled_start + timedelta(minutes=duration_min)

    now = datetime.now(timezone.utc)
    if scheduled_start <= now:
        raise ValidationError("scheduled_start must be in the future.")
    notice_hours = _int_platform_setting("appointment_min_notice_hours", 2)
    if scheduled_start < now + timedelta(hours=notice_hours):
        raise ValidationError(f"Appointments must be booked at least {notice_hours} hours in advance.")

    conflict = find_conflicting(lawyer_id=lawyer_id, start=scheduled_start, end=scheduled_end)
    if conflict:
        raise ConflictError("This time slot is already booked.")

    # Auto-create a Case if none was provided
    if not case_id:
        log.info(f"Auto-creating case for new appointment with lawyer {lawyer_id}")
        new_case = case_service.create_new_case(
            title=f"Consultation: {reason[:30]}..." if reason else "Initial Appointment",
            description=f"Auto-generated workspace for appointment booked on {scheduled_start.strftime('%Y-%m-%d')}.",
            lawyer_id=lawyer_id,
            customer_id=customer_id,
            category_id=None,
            tags=["auto-generated", "appointment"],
            priority="medium",
            actor_id=customer_id
        )
        case_id = str(new_case["_id"])

    pilot = not is_payments_enabled(SCOPE_APPOINTMENT)
    appointment = create_appointment(
        lawyer_id=lawyer_id,
        customer_id=customer_id,
        appointment_type=appointment_type,
        scheduled_start=scheduled_start,
        scheduled_end=scheduled_end,
        case_id=case_id,
        location=location,
        meeting_link=meeting_link,
        payment_required=not pilot,
        pilot_mode=pilot,
        reason=reason,
    )

    # Link to case timeline (FR-17)
    from models.case_timeline_event import add_event
    add_event(
        case_id=case_id,
        event_type="appointment",
        actor_id=customer_id,
        description=f"Appointment {appointment['appointment_number']} booked",
        metadata={"appointment_id": str(appointment["_id"])},
    )

    write_audit(
        module="appointment", action="booked", entity_type="appointment",
        entity_id=appointment["_id"],
        after_state={"appointment_number": appointment["appointment_number"], "scheduled_start": scheduled_start.isoformat(), "pilot_mode": pilot, "case_id": case_id},
        actor_id=ObjectId(customer_id),
    )

    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    lawyer = find_by_id(lawyer_id)
    trigger_activity_notification(
        actor_id=customer_id,
        recipient_id=lawyer_id,
        action="appointment.booked",
        entity_name=reason or "New Appointment",
        extra_data={
            "appointment_number": appointment["appointment_number"],
            "date": scheduled_start.strftime("%b %d, %Y"),
            "time": scheduled_start.strftime("%I:%M %p"),
            "lawyer_name": lawyer.get("full_name", "Lawyer") if lawyer else "Lawyer"
        }
    )
    return appointment


def get_appointment(*, appointment_id: str, actor_id: str, roles: list[str]) -> dict:
    appt = find_appointment(appointment_id)
    if not appt:
        raise NotFoundError("Appointment not found.")
    _assert_access(appt, actor_id, roles)

    users_col = get_collection(Collections.USERS)
    if appt.get("lawyer_id"):
        lawyer = users_col.find_one({"_id": ObjectId(str(appt["lawyer_id"]))}, {"full_name": 1})
        if lawyer and lawyer.get("full_name"):
            appt["lawyer_name"] = lawyer["full_name"]
    if appt.get("customer_id"):
        customer = users_col.find_one({"_id": ObjectId(str(appt["customer_id"]))}, {"full_name": 1})
        if customer and customer.get("full_name"):
            appt["customer_name"] = customer["full_name"]

    return appt


def list_my_appointments(*, actor_id: str, roles: list[str],
                         status: str | None = None,
                         from_dt=None, to_dt=None,
                         target_lawyer_id: str | None = None,
                         case_id: str | None = None) -> list[dict]:
    
    if "lawyer" in roles:
        appts = list_appointments(lawyer_id=actor_id, status=status, from_dt=from_dt, to_dt=to_dt, case_id=case_id)
    elif target_lawyer_id:
        appts = list_appointments(lawyer_id=target_lawyer_id, status=status, from_dt=from_dt, to_dt=to_dt, case_id=case_id)
    else:
        appts = list_appointments(customer_id=actor_id, status=status, from_dt=from_dt, to_dt=to_dt, case_id=case_id)

    users_col = get_collection(Collections.USERS)
    
    for a in appts:
        a["_id"] = str(a["_id"])
        a["lawyer_id"] = str(a["lawyer_id"])
        a["customer_id"] = str(a["customer_id"])
        if a.get("case_id"): a["case_id"] = str(a["case_id"])
        
        lawyer = users_col.find_one({"_id": ObjectId(a["lawyer_id"])}, {"full_name": 1})
        if lawyer:
            a["lawyer_name"] = lawyer.get("full_name")
            
        customer = users_col.find_one({"_id": ObjectId(a["customer_id"])}, {"full_name": 1})
        if customer:
            a["customer_name"] = customer.get("full_name")

        if target_lawyer_id and "lawyer" not in roles:
            a["customer_name"] = "Reserved"
            a["reason"] = "Booked by another client"
            a["case_id"] = None

    return appts


def reschedule_appointment(
    *,
    appointment_id: str,
    new_start: datetime,
    duration_min: int,
    actor_id: str,
    roles: list[str],
) -> dict:
    appt = find_appointment(appointment_id)
    if not appt:
        raise NotFoundError("Appointment not found.")
    _assert_access(appt, actor_id, roles)
    if appt["status"] in ("completed", "cancelled"):
        raise BusinessRuleError(f"Cannot reschedule a {appt['status']} appointment.")

    new_start = _parse_datetime(new_start)
    new_end = new_start + timedelta(minutes=duration_min)

    conflict = find_conflicting(
        lawyer_id=appt["lawyer_id"], start=new_start, end=new_end
    )
    if conflict and str(conflict["_id"]) != str(appt["_id"]):
        raise ConflictError("New slot is already booked.")

    updated = update_appointment(
        appointment_id,
        {"scheduled_start": new_start, "scheduled_end": new_end, "status": "rescheduled"},
    )
    write_audit(
        module="appointment", action="rescheduled", entity_type="appointment",
        entity_id=appt["_id"], before_state={"scheduled_start": appt["scheduled_start"].isoformat()},
        after_state={"scheduled_start": new_start.isoformat()}, actor_id=ObjectId(actor_id),
    )

    other = appt["customer_id"] if str(appt["lawyer_id"]) == str(actor_id) else appt["lawyer_id"]
    
    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    trigger_activity_notification(
        actor_id=actor_id, recipient_id=other, action="appointment.rescheduled",
        entity_name="Appointment Rescheduled",
        extra_data={
            "appointment_number": appt["appointment_number"],
            "date": new_start.strftime("%b %d, %Y"),
            "time": new_start.strftime("%I:%M %p"),
        }
    )
    return updated


def cancel_my_appointment(
    *, appointment_id: str, reason: str | None, actor_id: str, roles: list[str]
) -> dict:
    appt = find_appointment(appointment_id)
    if not appt:
        raise NotFoundError("Appointment not found.")
    _assert_access(appt, actor_id, roles)
    if appt["status"] in ("completed", "cancelled"):
        raise BusinessRuleError(f"Appointment already {appt['status']}.")

    if not {"admin", "support"}.intersection(roles or []):
        cancel_window_hours = _int_platform_setting("appointment_cancel_window_hours", 24)
        starts_at = _parse_datetime(appt["scheduled_start"])
        if starts_at <= datetime.now(timezone.utc) + timedelta(hours=cancel_window_hours):
            raise BusinessRuleError(
                f"Appointments cannot be cancelled within {cancel_window_hours} hours of their start time."
            )

    updated = cancel_appointment(appointment_id, by_user_id=actor_id, reason=reason)
    write_audit(
        module="appointment", action="cancelled", entity_type="appointment",
        entity_id=appt["_id"], before_state={"status": appt["status"]},
        after_state={"status": "cancelled"}, actor_id=ObjectId(actor_id),
        extra={"reason": reason} if reason else None,
    )

    other = appt["customer_id"] if str(appt["lawyer_id"]) == str(actor_id) else appt["lawyer_id"]
    
    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    trigger_activity_notification(
        actor_id=actor_id, recipient_id=other, action="appointment.cancelled",
        entity_name="Appointment Cancelled",
        extra_data={
            "appointment_number": appt["appointment_number"],
            "reason": reason or "Not specified",
        }
    )
    return updated


def accept_appointment(*, appointment_id: str, actor_id: str, roles: list[str]) -> dict:
    appt = find_appointment(appointment_id)
    if not appt:
        raise NotFoundError("Appointment not found.")
    _assert_lawyer_or_admin(appt, actor_id, roles)
    
    if appt["status"] != "pending":
        raise BusinessRuleError("Only pending appointments can be accepted.")

    updated = confirm_appointment(appointment_id)
    
    write_audit(
        module="appointment", action="accepted", entity_type="appointment",
        entity_id=appt["_id"], before_state={"status": "pending"},
        after_state={"status": "confirmed"}, actor_id=ObjectId(actor_id),
    )
    
    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    trigger_activity_notification(
        actor_id=actor_id, recipient_id=appt["customer_id"], action="appointment.accepted",
        entity_name="Appointment Accepted",
        extra_data={"appointment_number": appt["appointment_number"]}
    )
    return updated


def mark_in_progress(*, appointment_id: str, actor_id: str, roles: list[str]) -> dict:
    appt = find_appointment(appointment_id)
    if not appt:
        raise NotFoundError("Appointment not found.")
    _assert_lawyer_or_admin(appt, actor_id, roles)
    if appt["status"] not in ("confirmed", "rescheduled"):
        raise BusinessRuleError(f"Cannot start an appointment with status '{appt['status']}'.")
    updated = update_appointment(appointment_id, {"status": "in_progress", "started_at": utcnow()})

    write_audit(
        module="appointment", action="in_progress", entity_type="appointment",
        entity_id=appt["_id"], actor_id=ObjectId(actor_id),
    )

    trigger_activity_notification(
        actor_id=actor_id, recipient_id=appt["customer_id"], action="appointment.in_progress",
        entity_name="Appointment Started",
        extra_data={"appointment_number": appt["appointment_number"]}
    )

    return updated


def mark_completed(*, appointment_id: str, actor_id: str, roles: list[str]) -> dict:
    appt = find_appointment(appointment_id)
    if not appt:
        raise NotFoundError("Appointment not found.")
    _assert_lawyer_or_admin(appt, actor_id, roles)
    if appt["status"] in ("completed", "cancelled", "no_show"):
        raise BusinessRuleError(f"Cannot complete an appointment with status '{appt['status']}'.")
    updated = update_appointment(appointment_id, {"status": "completed"})
    
    write_audit(
        module="appointment", action="completed", entity_type="appointment",
        entity_id=appt["_id"], actor_id=ObjectId(actor_id),
    )
    
    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    trigger_activity_notification(
        actor_id=actor_id, recipient_id=appt["customer_id"], action="appointment.completed",
        entity_name="Appointment Completed",
        extra_data={"appointment_number": appt["appointment_number"]}
    )

    try:
        from services import loyalty_service
        loyalty_service.earn(
            user_id=appt["customer_id"],
            role="customer",
            action="customer.appointment_attended",
            reference_type="appointment",
            reference_id=appt["_id"],
        )
    except Exception:
        pass

    return updated


def mark_no_show(*, appointment_id: str, actor_id: str, roles: list[str]) -> dict:
    appt = find_appointment(appointment_id)
    if not appt:
        raise NotFoundError("Appointment not found.")
    _assert_lawyer_or_admin(appt, actor_id, roles)
    if appt["status"] in ("completed", "cancelled", "no_show"):
        raise BusinessRuleError(f"Cannot mark no-show for an appointment with status '{appt['status']}'.")
    
    updated = update_appointment(appointment_id, {"status": "no_show"})
    
    write_audit(
        module="appointment", action="no_show", entity_type="appointment",
        entity_id=appt["_id"], actor_id=ObjectId(actor_id),
    )
    
    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    trigger_activity_notification(
        actor_id=actor_id, recipient_id=appt["customer_id"], action="appointment.no_show",
        entity_name="Missed Appointment",
        extra_data={"appointment_number": appt["appointment_number"]}
    )

    try:
        from services import loyalty_service
        loyalty_service.earn(
            user_id=appt["customer_id"],
            role="customer",
            action="customer.appointment_no_show",
            reference_type="appointment",
            reference_id=appt["_id"],
        )
    except Exception:
        pass

    return updated


# ==================================================================
# Extensions
# ==================================================================
def request_appointment_extension(*, appointment_id, actor_id, roles, new_start, duration_min, reason):
    appt = find_appointment(appointment_id)
    if not appt: raise NotFoundError("Not found")
    
    new_start = _parse_datetime(new_start)
    new_end = new_start + timedelta(minutes=duration_min)
    
    conflict = find_conflicting(lawyer_id=appt["lawyer_id"], start=new_start, end=new_end)
    if conflict and str(conflict["_id"]) != str(appt["_id"]):
        raise ConflictError("The proposed time is already booked.")
        
    updated = request_extension(appointment_id, actor_id, new_start, new_end, reason)
    
    other_id = appt["customer_id"] if str(appt["lawyer_id"]) == str(actor_id) else appt["lawyer_id"]
    
    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    trigger_activity_notification(
        actor_id=actor_id, recipient_id=other_id, action="appointment.extension_requested", 
        entity_name="Time Change Requested",
        extra_data={
            "appointment_number": appt["appointment_number"],
            "date": new_start.strftime("%b %d, %Y"),
            "time": new_start.strftime("%I:%M %p"),
            "reason": reason
        }
    )
    return updated


def respond_appointment_extension(*, appointment_id, actor_id, roles, status):
    appt = find_appointment(appointment_id)
    if not appt: raise NotFoundError("Not found")
    req = appt.get("extension_request")
    if not req or req["status"] != "pending":
        raise BusinessRuleError("No pending extension request.")
    if str(req["requested_by"]) == str(actor_id):
        raise BusinessRuleError("You cannot respond to your own request.")
    
    updated = respond_to_extension(appointment_id, status)
    
    # ★ TRIGGER OMNICHANNEL NOTIFICATION
    trigger_activity_notification(
        actor_id=actor_id, recipient_id=req["requested_by"], action="appointment.extension_responded",
        entity_name="Time Change Responded",
        extra_data={
            "appointment_number": appt["appointment_number"],
            "status": status
        }
    )
    return updated


# ==================================================================
# Helpers
# ==================================================================
def _assert_access(appt: dict, actor_id: str, roles: list[str]) -> None:
    if "admin" in roles:
        return
    if str(appt["lawyer_id"]) == str(actor_id):
        return
    if str(appt["customer_id"]) == str(actor_id):
        return
    raise PermissionDeniedError("You do not have access to this appointment.")


def _assert_lawyer_or_admin(appt: dict, actor_id: str, roles: list[str]) -> None:
    if "admin" in roles:
        return
    if str(appt["lawyer_id"]) == str(actor_id):
        return
    raise PermissionDeniedError("Only the assigned lawyer can do this.")


def _parse_datetime(val) -> datetime:
    if isinstance(val, datetime):
        dt_obj = val
    elif isinstance(val, str):
        try:
            dt_obj = datetime.fromisoformat(val.replace("Z", "+00:00"))
        except ValueError:
            raise ValidationError(f"Invalid date format: {val}")
    else:
        raise ValidationError("Invalid date type provided.")
        
    if dt_obj.tzinfo is None:
        return dt_obj.replace(tzinfo=timezone.utc)
    return dt_obj






