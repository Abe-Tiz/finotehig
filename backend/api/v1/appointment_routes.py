"""Appointment routes — SRS §3.2."""

from flask import Blueprint, g, request
from datetime import datetime

from core.exceptions import ValidationError, ConflictError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.appointment_schema import (
    AppointmentBookSchema, AppointmentCancelSchema, AppointmentRescheduleSchema, SetAvailabilitySchema,
)
from services import appointment_service

bp = Blueprint("appointments", __name__)

def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body

def _roles() -> list[str]:
    return g.current_user.get("roles", [])

def _parse_date(iso: str, field: str):
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except ValueError:
        raise ValidationError(f"Invalid '{field}' date. Use ISO 8601.")

@bp.post("/availability/lock")
@require_authentication
def lock_availability():
    data = _json()
    success = appointment_service.lock_slot(
        lawyer_id=data["lawyer_id"], day_of_week=data["day_of_week"],
        start_time=data["start_time"], customer_id=g.current_user["id"]
    )
    if not success:
        raise ConflictError("Slot is currently being booked by someone else.")
    return success({"locked": True})

@bp.post("/<appointment_id>/extend")
@require_permission("appointment.update")
def request_extension(appointment_id):
    data = _json()
    return success(appointment_service.request_appointment_extension(
        appointment_id=appointment_id, actor_id=g.current_user["id"], roles=_roles(),
        new_start=data["new_start"], duration_min=data.get("duration_min", 30), reason=data.get("reason")
    ))

@bp.post("/<appointment_id>/extension-response")
@require_permission("appointment.update")
def respond_extension(appointment_id):
    data = _json()
    return success(appointment_service.respond_appointment_extension(
        appointment_id=appointment_id, actor_id=g.current_user["id"], roles=_roles(), status=data["status"]
    ))

@bp.get("/availability/<lawyer_id>")
@require_authentication
def get_availability(lawyer_id):
    return success(appointment_service.get_availability(lawyer_id))

@bp.put("/availability")
@require_permission("appointment.create")
def set_availability():
    data = SetAvailabilitySchema().load(_json())
    return success(appointment_service.set_availability(lawyer_id=g.current_user["id"], slots=data["slots"]))

@bp.post("/availability/slot")
@require_permission("appointment.create")
def add_slot():
    return created(appointment_service.add_slot(lawyer_id=g.current_user["id"], slot_data=_json()))

@bp.patch("/availability/slot/<slot_id>")
@require_permission("appointment.create")
def edit_slot(slot_id):
    return success(appointment_service.edit_slot(slot_id=slot_id, updates=_json()))

@bp.delete("/availability/slot/<slot_id>")
@require_permission("appointment.create")
def delete_slot(slot_id):
    appointment_service.remove_slot(slot_id=slot_id)
    return success(message="Slot removed.")

@bp.post("")
@require_permission("appointment.create")
def book():
    data = AppointmentBookSchema().load(_json())
    appt = appointment_service.book_appointment(
        customer_id=g.current_user["id"], lawyer_id=data["lawyer_id"],
        appointment_type=data["appointment_type"], scheduled_start=data["scheduled_start"],
        duration_min=data.get("duration_min", 30), case_id=data.get("case_id"),
        location=data.get("location"), meeting_link=data.get("meeting_link"), reason=data.get("reason"),
    )
    return created(appt, message="Appointment booked.")

@bp.get("")
@require_permission("appointment.read")
def list_mine():
    status = request.args.get("status")
    from_str = request.args.get("from")
    to_str = request.args.get("to")
    target_lawyer_id = request.args.get("lawyer_id")
    case_id = request.args.get("case_id")

    from_dt = _parse_date(from_str, "from") if from_str else None
    to_dt = _parse_date(to_str, "to") if to_str else None

    # 1. Fetch the raw data
    result = appointment_service.list_my_appointments(
        actor_id=g.current_user["id"], 
        roles=_roles(), 
        status=status,
        from_dt=from_dt,
        to_dt=to_dt,
        target_lawyer_id=target_lawyer_id,
        case_id=case_id 
    )

    # 2. Calculate Stats
    stats = {"total": len(result), "pending": 0, "confirmed": 0, "completed": 0, "cancelled": 0}
    for a in result:
        if a["status"] in stats: 
            stats[a["status"]] += 1

    # 3. Return envelope
    return success({
        "items": result, 
        "meta": {"stats": stats}
    })

@bp.get("/<appointment_id>")
@require_permission("appointment.read")
def get_one(appointment_id):
    return success(appointment_service.get_appointment(appointment_id=appointment_id, actor_id=g.current_user["id"], roles=_roles()))

@bp.post("/<appointment_id>/reschedule")
@require_permission("appointment.update")
def reschedule(appointment_id):
    data = AppointmentRescheduleSchema().load(_json())
    return success(appointment_service.reschedule_appointment(
        appointment_id=appointment_id, new_start=data["new_start"],
        duration_min=data.get("duration_min", 30), actor_id=g.current_user["id"], roles=_roles()
    ))

@bp.post("/<appointment_id>/no-show")
@require_permission("appointment.update")
def mark_no_show(appointment_id):
    return success(appointment_service.mark_no_show(appointment_id=appointment_id, actor_id=g.current_user["id"], roles=_roles()))

@bp.post("/<appointment_id>/cancel")
@require_permission("appointment.update")
def cancel(appointment_id):
    data = AppointmentCancelSchema().load(_json())
    return success(appointment_service.cancel_my_appointment(appointment_id=appointment_id, reason=data.get("reason"), actor_id=g.current_user["id"], roles=_roles()))

@bp.post("/<appointment_id>/accept")
@require_permission("appointment.update")
def accept(appointment_id):
    return success(appointment_service.accept_appointment(appointment_id=appointment_id, actor_id=g.current_user["id"], roles=_roles()))

@bp.post("/<appointment_id>/start")
@require_permission("appointment.update")
def start(appointment_id):
    return success(appointment_service.mark_in_progress(appointment_id=appointment_id, actor_id=g.current_user["id"], roles=_roles()))

@bp.post("/<appointment_id>/complete")
@require_permission("appointment.update")
def complete(appointment_id):
    return success(appointment_service.mark_completed(appointment_id=appointment_id, actor_id=g.current_user["id"], roles=_roles()))









# """Appointment routes — SRS §3.2."""

# from flask import Blueprint, g, request

# from core.exceptions import ValidationError,ConflictError
# from core.permissions import require_authentication, require_permission
# from core.response import created, success
# from schemas.appointment_schema import (
#     AppointmentBookSchema,
#     AppointmentCancelSchema,
#     AppointmentRescheduleSchema,
#     SetAvailabilitySchema,
# )
# from services import appointment_service
# from datetime import datetime


# bp = Blueprint("appointments", __name__)


# def _json() -> dict:
#     body = request.get_json(silent=True)
#     if not isinstance(body, dict):
#         raise ValidationError("Request body must be a JSON object.")
#     return body


# def _roles() -> list[str]:
#     return g.current_user.get("roles", [])



# def _parse_date(iso: str, field: str):
#     try:
#         return datetime.fromisoformat(iso.replace("Z", "+00:00"))
#     except ValueError:
#         raise ValidationError(f"Invalid '{field}' date. Use ISO 8601.")

# @bp.post("/availability/lock")
# @require_authentication
# def lock_availability():
#     data = _json()
#     success = appointment_service.lock_slot(
#         lawyer_id=data["lawyer_id"], day_of_week=data["day_of_week"],
#         start_time=data["start_time"], customer_id=g.current_user["id"]
#     )
#     if not success:
#         raise ConflictError("Slot is currently being booked by someone else.")
#     return success({"locked": True})

# @bp.post("/<appointment_id>/extend")
# @require_permission("appointment.update")
# def request_extension(appointment_id):
#     data = _json()
#     return success(appointment_service.request_appointment_extension(
#         appointment_id=appointment_id, 
#         actor_id=g.current_user["id"], 
#         roles=_roles(),
#         new_start=data["new_start"], 
#         duration_min=data.get("duration_min", 30), 
#         reason=data.get("reason") # ★ Ensure this is passed
#     ))

# @bp.post("/<appointment_id>/extension-response")
# @require_permission("appointment.update")
# def respond_extension(appointment_id):
#     data = _json()
#     return success(appointment_service.respond_appointment_extension(
#         appointment_id=appointment_id, actor_id=g.current_user["id"], roles=_roles(), status=data["status"]
#     ))


# # ---------- Availability ----------
# @bp.get("/availability/<lawyer_id>")
# @require_authentication
# def get_availability(lawyer_id):
#     return success(appointment_service.get_availability(lawyer_id))


# @bp.put("/availability")
# @require_permission("appointment.create")
# def set_availability():
#     data = SetAvailabilitySchema().load(_json())
#     return success(appointment_service.set_availability(
#         lawyer_id=g.current_user["id"], slots=data["slots"]
#     ))


# @bp.post("/availability/slot")
# @require_permission("appointment.create")
# def add_slot():
#     return created(appointment_service.add_slot(
#         lawyer_id=g.current_user["id"], slot_data=_json()
#     ))


# @bp.patch("/availability/slot/<slot_id>")
# @require_permission("appointment.create")
# def edit_slot(slot_id):
#     return success(appointment_service.edit_slot(slot_id=slot_id, updates=_json()))


# @bp.delete("/availability/slot/<slot_id>")
# @require_permission("appointment.create")
# def delete_slot(slot_id):
#     appointment_service.remove_slot(slot_id=slot_id)
#     return success(message="Slot removed.")


# # ---------- Booking ----------
# # @bp.post("")
# # @require_permission("appointment.create")
# # def book():
# #     data = AppointmentBookSchema().load(_json())
# #     appt = appointment_service.book_appointment(
# #         customer_id=g.current_user["id"],
# #         lawyer_id=data["lawyer_id"],
# #         appointment_type=data["appointment_type"],
# #         scheduled_start=data["scheduled_start"],
# #         duration_min=data.get("duration_min", 30),
# #         case_id=data.get("case_id"),
# #         location=data.get("location"),
# #         meeting_link=data.get("meeting_link"),
# #         reason=data.get("reason"),
# #     )
# #     return created(appt, message="Appointment booked.")


# # @bp.get("")
# # @require_permission("appointment.read")
# # def list_mine():
# #     status = request.args.get("status")
# #     from_str = request.args.get("from")
# #     to_str = request.args.get("to")
# #     target_lawyer_id = request.args.get("lawyer_id")

# #     from_dt = _parse_date(from_str, "from") if from_str else None
# #     to_dt = _parse_date(to_str, "to") if to_str else None

# #     return success(appointment_service.list_my_appointments(
# #         actor_id=g.current_user["id"], 
# #         roles=_roles(), 
# #         status=status,
# #         from_dt=from_dt,
# #         to_dt=to_dt,
# #         target_lawyer_id=target_lawyer_id
# #     ))

# # ---------- Booking ----------
# @bp.post("")
# @require_permission("appointment.create")
# def book():
#     data = AppointmentBookSchema().load(_json())
#     appt = appointment_service.book_appointment(
#         customer_id=g.current_user["id"],
#         lawyer_id=data["lawyer_id"],
#         appointment_type=data["appointment_type"],
#         scheduled_start=data["scheduled_start"],
#         duration_min=data.get("duration_min", 30),
#         case_id=data.get("case_id"),
#         location=data.get("location"),
#         meeting_link=data.get("meeting_link"),
#         reason=data.get("reason"),
#     )
#     return created(appt, message="Appointment booked.")

# @bp.get("")
# @require_permission("appointment.read")
# def list_mine():
#     status = request.args.get("status")
#     from_str = request.args.get("from")
#     to_str = request.args.get("to")
#     target_lawyer_id = request.args.get("lawyer_id")
#     case_id = request.args.get("case_id") # ★ NEW: Accept case_id

#     from_dt = _parse_date(from_str, "from") if from_str else None
#     to_dt = _parse_date(to_str, "to") if to_str else None

#     return success(appointment_service.list_my_appointments(
#         actor_id=g.current_user["id"], 
#         roles=_roles(), 
#         status=status,
#         from_dt=from_dt,
#         to_dt=to_dt,
#         target_lawyer_id=target_lawyer_id,
#         case_id=case_id # ★ Pass it to the service
#     ))

# @bp.get("/<appointment_id>")
# @require_permission("appointment.read")
# def get_one(appointment_id):
#     return success(appointment_service.get_appointment(
#         appointment_id=appointment_id,
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#     ))

# @bp.post("/<appointment_id>/reschedule")
# @require_permission("appointment.update")
# def reschedule(appointment_id):
#     data = AppointmentRescheduleSchema().load(_json())
#     return success(appointment_service.reschedule_appointment(
#         appointment_id=appointment_id,
#         new_start=data["new_start"],
#         duration_min=data.get("duration_min", 30),
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#     ))

# # @bp.post("/<appointment_id>/cancel")
# # @require_permission("appointment.update")
# # def cancel(appointment_id):
# #     data = AppointmentCancelSchema().load(_json())
# #     return success(appointment_service.cancel_my_appointment(
# #         appointment_id=appointment_id,
# #         reason=data.get("reason"),
# #         actor_id=g.current_user["id"],
# #         roles=_roles(),
# #     ))

# # @bp.post("/<appointment_id>/complete")
# # @require_permission("appointment.update")
# # def complete(appointment_id):
# #     return success(appointment_service.mark_completed(
# #         appointment_id=appointment_id,
# #         actor_id=g.current_user["id"],
# #         roles=_roles(),
# #     ))

# # ★ NEW: NO SHOW ROUTE
# @bp.post("/<appointment_id>/no-show")
# @require_permission("appointment.update")
# def mark_no_show(appointment_id):
#     return success(appointment_service.mark_no_show(
#         appointment_id=appointment_id,
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#     ))


# # @bp.get("/<appointment_id>")
# # @require_permission("appointment.read")
# # def get_one(appointment_id):
# #     return success(appointment_service.get_appointment(
# #         appointment_id=appointment_id,
# #         actor_id=g.current_user["id"],
# #         roles=_roles(),
# #     ))


# # @bp.post("/<appointment_id>/reschedule")
# # @require_permission("appointment.update")
# # def reschedule(appointment_id):
# #     data = AppointmentRescheduleSchema().load(_json())
# #     return success(appointment_service.reschedule_appointment(
# #         appointment_id=appointment_id,
# #         new_start=data["new_start"],
# #         duration_min=data.get("duration_min", 30),
# #         actor_id=g.current_user["id"],
# #         roles=_roles(),
# #     ))


# @bp.post("/<appointment_id>/cancel")
# @require_permission("appointment.update")
# def cancel(appointment_id):
#     data = AppointmentCancelSchema().load(_json())
#     return success(appointment_service.cancel_my_appointment(
#         appointment_id=appointment_id,
#         reason=data.get("reason"),
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#     ))

# @bp.post("/<appointment_id>/accept")
# @require_permission("appointment.update")
# def accept(appointment_id):
#     return success(appointment_service.accept_appointment(
#         appointment_id=appointment_id,
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#     ))

# @bp.post("/<appointment_id>/complete")
# @require_permission("appointment.update")
# def complete(appointment_id):
#     return success(appointment_service.mark_completed(
#         appointment_id=appointment_id,
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#     ))