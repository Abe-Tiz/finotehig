"""Event routes — SRS FR-137 → FR-139."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success,error
from schemas.event_schema import EventCreateSchema, EventUpdateSchema
from services import event_service
from core.logger import get_logger
from marshmallow import ValidationError as MarshmallowValidationError

log = get_logger(__name__)

bp = Blueprint("events", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


# @bp.get("")
# @require_permission("event.read")
# def browse():
#     return success(event_service.browse(event_type=request.args.get("event_type")))


@bp.get("")
@require_permission("event.read")
def browse():
    # Pass roles and user_id so the service knows WHO is asking
    return success(event_service.browse(
        event_type=request.args.get("event_type"),
        roles=_roles(),
        user_id=g.current_user["id"]
    ))


@bp.post("")
@require_permission("event.create")
def create_event():
    raw_data = _json()
    log.info("🚀 [BACKEND] Incoming create_event payload: %s", raw_data)
    
    try:
        # Validate schema
        data = EventCreateSchema().load(raw_data)
    except MarshmallowValidationError as err:
        log.error("❌ [BACKEND] Schema Validation Error: %s", err.messages)
    
        raise ValidationError(f"Validation failed: {err.messages}")
        
    try:
        result = event_service.create(organizer_id=g.current_user["id"], data=data)
        log.info("[BACKEND] Event created successfully: %s", result.get("_id"))
        return created(result)
    except Exception as e:
        log.exception("❌ [BACKEND] Failed to create event in service layer")
        raise e  

@bp.get("/<event_id>")
@require_permission("event.read")
def get_one(event_id):
    return success(event_service.get_one(event_id=event_id, user_id=g.current_user["id"]))


@bp.patch("/<event_id>")
@require_permission("event.update")
def update_event(event_id):
    data = EventUpdateSchema().load(_json(), partial=True)
    return success(event_service.update(
        event_id=event_id, updates=data,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.post("/<event_id>/publish")
@require_permission("event.update")
def publish(event_id):
    return success(event_service.publish(
        event_id=event_id, actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.post("/<event_id>/register")
@require_permission("event.register")
def register(event_id):
    return created(event_service.register(
        event_id=event_id, user_id=g.current_user["id"],
    ))


@bp.get("/registrations/me")
@require_authentication
def my_registrations():
    return success(event_service.my_registrations(user_id=g.current_user["id"]))


@bp.get("/<event_id>/attendees")
@require_permission("event.update")
def attendees(event_id):
    return success(event_service.attendees(
        event_id=event_id, actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.post("/<event_id>/attendance/<user_id>")
@require_permission("event.update")
def mark_attendance(event_id, user_id):
    return success(event_service.mark_attendance(
        event_id=event_id, user_id=user_id,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.get("/certificates/me")
@require_authentication
def my_certificates():
    return success(event_service.my_certificates(user_id=g.current_user["id"]))