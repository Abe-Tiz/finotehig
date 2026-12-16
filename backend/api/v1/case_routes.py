"""Case routes — SRS §3.1."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.case_schema import (
    CaseCreateSchema,
    CaseNoteSchema,
    CaseStatusSchema,
    CaseUpdateSchema,
)
from services import case_service
from services.notification_service import trigger_activity_notification


bp = Blueprint("cases", __name__)


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


# ---------- Categories ----------
@bp.get("/categories")
@require_authentication
def list_categories():
    return success(case_service.get_categories())


# ---------- CRUD ----------
@bp.post("")
@require_permission("case.create")
def create_case():
    data = CaseCreateSchema().load(_json())
    case = case_service.create_new_case(
        title=data["title"],
        description=data.get("description"),
        lawyer_id=data["lawyer_id"],
        customer_id=data["customer_id"],
        category_id=data.get("category_id"),
        tags=data.get("tags"),
        priority=data.get("priority", "medium"),
        actor_id=g.current_user["id"],
    )
  
    trigger_activity_notification(
        actor_id=g.current_user["id"],
        recipient_id=case["customer_id"],
        action="case_created",  
        entity_name=case["title"],
        extra_data={"case_number": case["case_number"]}
        )

    return created(case, message="Case created.")


@bp.get("")
@require_permission("case.read")
def list_cases():
    page = int(request.args.get("page", 1))
    page_size = int(request.args.get("page_size", 20))
    
    # ★ Convert empty strings to None so they don't break the queries
    status = request.args.get("status") or None
    category_id = request.args.get("category_id") or None
    tags = request.args.getlist("tag") or None
    search = request.args.get("search") or request.args.get("q") or None
    target_lawyer_id = request.args.get("lawyer_id") or None
    scope = request.args.get("scope", "own")

    # 1. Fetch paginated items
    result = case_service.search_cases(
        actor_id=g.current_user["id"],
        roles=_roles(),
        page=page,
        page_size=page_size,
        status=status,
        category_id=category_id,
        tags=tags,
        search=search,
        scope=scope,
        target_lawyer_id=target_lawyer_id
    )

    # 2. Fetch stats
    stats = case_service.get_case_stats(
        actor_id=g.current_user["id"],
        roles=_roles(),
        search=search,
        target_lawyer_id=target_lawyer_id
    )

    # 3. Return standard response
    response_data = {
        "items": result["items"],
        "meta": {
            "pagination": {
                "page": result["page"],
                "page_size": result["page_size"],
                "total": result["total"],
                "total_pages": (result["total"] + result["page_size"] - 1) // result["page_size"]
            },
            "stats": stats
        }
    }
    return success(response_data)


@bp.get("/<case_id>")
@require_permission("case.read")
def get_case(case_id):
    return success(case_service.get_case(
        case_id=case_id, actor_id=g.current_user["id"], roles=_roles()
    ))


@bp.patch("/<case_id>")
@require_permission("case.update")
def update_case(case_id):
    data = CaseUpdateSchema().load(_json(), partial=True)
    return success(case_service.edit_case(
        case_id=case_id, updates=data,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.post("/<case_id>/status")
@require_permission("case.update")
def change_case_status(case_id):
    data = CaseStatusSchema().load(_json())
    return success(case_service.change_status(
        case_id=case_id, new_status=data["status"],
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.delete("/<case_id>")
@require_permission("case.delete")
def delete_case(case_id):
    case_service.remove_case(
        case_id=case_id, actor_id=g.current_user["id"], roles=_roles()
    )

    return success(message="Case deleted.")


# ---------- Notes ----------
@bp.post("/<case_id>/notes")
@require_permission("case.update")
def add_note(case_id):
    data = CaseNoteSchema().load(_json())
    note = case_service.add_case_note(
        case_id=case_id,
        content=data["content"],
        is_private=data.get("is_private", False),
        attachments=data.get("attachments"),
        actor_id=g.current_user["id"],
        roles=_roles(),
    )
    return created(note, message="Note added.")


@bp.get("/<case_id>/notes")
@require_permission("case.read")
def list_notes(case_id):
    return success(case_service.get_case_notes(
        case_id=case_id, actor_id=g.current_user["id"], roles=_roles()
    ))


@bp.patch("/notes/<note_id>")
@require_permission("case.update")
def edit_note(note_id):
    data = CaseNoteSchema().load(_json(), partial=True)
    return success(case_service.edit_case_note(
        note_id=note_id, content=data["content"], actor_id=g.current_user["id"]
    ))


@bp.delete("/notes/<note_id>")
@require_permission("case.update")
def delete_note(note_id):
    case_service.remove_case_note(note_id=note_id, actor_id=g.current_user["id"])
    return success(message="Note deleted.")


# ---------- Timeline ----------
@bp.get("/<case_id>/timeline")
@require_permission("case.read")
def get_timeline(case_id):
    return success(case_service.get_case_timeline(
        case_id=case_id, actor_id=g.current_user["id"], roles=_roles()
    ))









# """Case routes — SRS §3.1."""

# from flask import Blueprint, g, request

# from core.exceptions import ValidationError
# from core.permissions import require_authentication, require_permission
# from core.response import created, paginated, success
# from schemas.case_schema import (
#     CaseCreateSchema,
#     CaseNoteSchema,
#     CaseStatusSchema,
#     CaseUpdateSchema,
# )
# from services import case_service

# bp = Blueprint("cases", __name__)


# def _json() -> dict:
#     body = request.get_json(silent=True)
#     if not isinstance(body, dict):
#         raise ValidationError("Request body must be a JSON object.")
#     return body


# def _roles() -> list[str]:
#     return g.current_user.get("roles", [])


# # ---------- Categories ----------
# @bp.get("/categories")
# @require_authentication
# def list_categories():
#     return success(case_service.get_categories())


# # ---------- CRUD ----------
# @bp.post("")
# @require_permission("case.create")
# def create_case():
#     data = CaseCreateSchema().load(_json())
#     case = case_service.create_new_case(
#         title=data["title"],
#         description=data.get("description"),
#         lawyer_id=data["lawyer_id"],
#         customer_id=data["customer_id"],
#         category_id=data.get("category_id"),
#         tags=data.get("tags"),
#         priority=data.get("priority", "medium"),
#         actor_id=g.current_user["id"],
#     )
#     return created(case, message="Case created.")


# @bp.get("")
# @require_permission("case.read")
# def list_cases():
#     result = case_service.search_cases(
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#         page=int(request.args.get("page", 1)),
#         page_size=int(request.args.get("page_size", 20)),
#         status=request.args.get("status"),
#         category_id=request.args.get("category_id"),
#         tags=request.args.getlist("tag") or None,
#         search=request.args.get("search"),
#         scope=request.args.get("scope", "own"),
#     )
#     return paginated(
#         result["items"],
#         page=result["page"],
#         page_size=result["page_size"],
#         total=result["total"],
#     )


# @bp.get("/<case_id>")
# @require_permission("case.read")
# def get_case(case_id):
#     return success(case_service.get_case(
#         case_id=case_id, actor_id=g.current_user["id"], roles=_roles()
#     ))


# @bp.patch("/<case_id>")
# @require_permission("case.update")
# def update_case(case_id):
#     data = CaseUpdateSchema().load(_json(), partial=True)
#     return success(case_service.edit_case(
#         case_id=case_id, updates=data,
#         actor_id=g.current_user["id"], roles=_roles(),
#     ))


# @bp.post("/<case_id>/status")
# @require_permission("case.update")
# def change_case_status(case_id):
#     data = CaseStatusSchema().load(_json())
#     return success(case_service.change_status(
#         case_id=case_id, new_status=data["status"],
#         actor_id=g.current_user["id"], roles=_roles(),
#     ))


# @bp.delete("/<case_id>")
# @require_permission("case.delete")
# def delete_case(case_id):
#     case_service.remove_case(
#         case_id=case_id, actor_id=g.current_user["id"], roles=_roles()
#     )
#     return success(message="Case deleted.")


# # ---------- Notes ----------
# @bp.post("/<case_id>/notes")
# @require_permission("case.update")
# def add_note(case_id):
#     data = CaseNoteSchema().load(_json())
#     note = case_service.add_case_note(
#         case_id=case_id,
#         content=data["content"],
#         is_private=data.get("is_private", False),
#         attachments=data.get("attachments"),
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#     )
#     return created(note, message="Note added.")


# @bp.get("/<case_id>/notes")
# @require_permission("case.read")
# def list_notes(case_id):
#     return success(case_service.get_case_notes(
#         case_id=case_id, actor_id=g.current_user["id"], roles=_roles()
#     ))


# @bp.patch("/notes/<note_id>")
# @require_permission("case.update")
# def edit_note(note_id):
#     data = CaseNoteSchema().load(_json(), partial=True)
#     return success(case_service.edit_case_note(
#         note_id=note_id, content=data["content"], actor_id=g.current_user["id"]
#     ))


# @bp.delete("/notes/<note_id>")
# @require_permission("case.update")
# def delete_note(note_id):
#     case_service.remove_case_note(note_id=note_id, actor_id=g.current_user["id"])
#     return success(message="Note deleted.")


# # ---------- Timeline ----------
# @bp.get("/<case_id>/timeline")
# @require_permission("case.read")
# def get_timeline(case_id):
#     return success(case_service.get_case_timeline(
#         case_id=case_id, actor_id=g.current_user["id"], roles=_roles()
#     ))