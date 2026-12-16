from flask import Blueprint, g, request
from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import success, created
from services import consultation_service

bp = Blueprint("consultations", __name__)

def _json():
    b = request.get_json(silent=True)
    if not isinstance(b, dict): raise ValidationError("JSON required")
    return b

def _roles():
    return g.current_user.get("roles", [])

@bp.post("")
@require_permission("consultation.create")
def request_consultation():
    data = _json()
    return created(consultation_service.request_consultation(
        customer_id=g.current_user["id"], lawyer_id=data["lawyer_id"], mode=data.get("mode", "chat"),
        fee_minor=data.get("fee_minor", 0), case_id=data.get("case_id"), topic=data.get("topic"),
    ))

@bp.get("")
@require_permission("consultation.read")
def list_consultations():
    status = request.args.get("status")
    case_id = request.args.get("case_id")
    
    # 1. Fetch the raw data
    rows = consultation_service.list_my_consultations(
        actor_id=g.current_user["id"], 
        roles=_roles(), 
        status=status, 
        case_id=case_id
    )

    # 2. Calculate Stats
    stats = {"total": len(rows), "requested": 0, "accepted": 0, "in_progress": 0, "completed": 0, "declined": 0, "cancelled": 0}
    for c in rows:
        if c["status"] in stats: 
            stats[c["status"]] += 1

    # 3. Return envelope
    return success({
        "items": rows, 
        "meta": {"stats": stats}
    })

@bp.get("/<consultation_id>")
@require_permission("consultation.read")
def get_consultation(consultation_id):
    return success(consultation_service.get_consultation(consultation_id=consultation_id, actor_id=g.current_user["id"], roles=_roles()))

@bp.get("/<consultation_id>/messages")
@require_authentication
def get_messages(consultation_id):
    rows = consultation_service.list_messages(
        consultation_id=consultation_id, actor_id=g.current_user["id"], roles=_roles(),
        after=request.args.get("after"), before=request.args.get("before"), limit=request.args.get("limit", 50),
    )
    return success(rows)

@bp.post("/<consultation_id>/messages/read")
@require_authentication
def mark_messages_read(consultation_id):
    count = consultation_service.mark_messages_read(consultation_id=consultation_id, actor_id=g.current_user["id"], roles=_roles())
    return success({"count": count})

@bp.get("/<consultation_id>/audit")
@require_authentication
def get_audit_trail(consultation_id):
    rows = consultation_service.list_audit_trail(consultation_id=consultation_id, actor_id=g.current_user["id"], roles=_roles(), limit=request.args.get("limit", 200))
    return success(rows)

@bp.post("/<consultation_id>/<action>")
@require_permission("consultation.update")
def handle_action(consultation_id, action):
    if action in ("accept", "decline"):
        return success(consultation_service.respond_to_request(consultation_id=consultation_id, actor_id=g.current_user["id"], roles=_roles(), action=action))
    if action == "join":
        return success(consultation_service.join_consultation(consultation_id=consultation_id, actor_id=g.current_user["id"], roles=_roles()))
    if action == "complete":
        return success(consultation_service.complete_consultation(consultation_id=consultation_id, actor_id=g.current_user["id"], roles=_roles()))
    if action == "cancel":
        body = request.get_json(silent=True) or {}
        return success(consultation_service.cancel_consultation(
            consultation_id=consultation_id, actor_id=g.current_user["id"], roles=_roles(), reason=body.get("reason"),
        ))
    raise ValidationError("Invalid action.")





# from flask import Blueprint, g, request

# from core.exceptions import ValidationError
# from core.permissions import require_authentication, require_permission
# from core.response import success, created
# from services import consultation_service

# bp = Blueprint("consultations", __name__)


# def _json():
#     b = request.get_json(silent=True)
#     if not isinstance(b, dict):
#         raise ValidationError("JSON required")
#     return b


# def _roles():
#     return g.current_user.get("roles", [])


# @bp.post("")
# @require_permission("consultation.create")
# def request_consultation():
#     data = _json()
#     return created(consultation_service.request_consultation(
#         customer_id=g.current_user["id"],
#         lawyer_id=data["lawyer_id"],
#         mode=data.get("mode", "chat"),
#         fee_minor=data.get("fee_minor", 0),
#         case_id=data.get("case_id"),
#         topic=data.get("topic"),
#     ))


# @bp.get("")
# @require_permission("consultation.read")
# def list_consultations():
#     return success(consultation_service.list_my_consultations(
#         actor_id=g.current_user["id"], roles=_roles(),
#     ))


# @bp.get("/<consultation_id>")
# @require_permission("consultation.read")
# def get_consultation(consultation_id):
#     return success(consultation_service.get_consultation(
#         consultation_id=consultation_id,
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#     ))


# # ── History (paginated) ──────────────────────────────────────────
# @bp.get("/<consultation_id>/messages")
# @require_authentication
# def get_messages(consultation_id):
#     rows = consultation_service.list_messages(
#         consultation_id=consultation_id,
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#         after=request.args.get("after"),
#         before=request.args.get("before"),
#         limit=request.args.get("limit", 50),
#     )
#     return success(rows)


# @bp.post("/<consultation_id>/messages/read")
# @require_authentication
# def mark_messages_read(consultation_id):
#     count = consultation_service.mark_messages_read(
#         consultation_id=consultation_id,
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#     )
#     return success({"count": count})


# # ── Audit trail ──────────────────────────────────────────────────
# @bp.get("/<consultation_id>/audit")
# @require_authentication
# def get_audit_trail(consultation_id):
#     rows = consultation_service.list_audit_trail(
#         consultation_id=consultation_id,
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#         limit=request.args.get("limit", 200),
#     )
#     return success(rows)


# # ── Actions ──────────────────────────────────────────────────────
# @bp.post("/<consultation_id>/<action>")
# @require_permission("consultation.update")
# def handle_action(consultation_id, action):
#     if action in ("accept", "decline"):
#         return success(consultation_service.respond_to_request(
#             consultation_id=consultation_id, actor_id=g.current_user["id"],
#             roles=_roles(), action=action,
#         ))
#     if action == "join":
#         return success(consultation_service.join_consultation(
#             consultation_id=consultation_id, actor_id=g.current_user["id"],
#             roles=_roles(),
#         ))
#     if action == "complete":
#         return success(consultation_service.complete_consultation(
#             consultation_id=consultation_id, actor_id=g.current_user["id"],
#             roles=_roles(),
#         ))
#     raise ValidationError("Invalid action.")