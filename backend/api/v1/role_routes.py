"""Role routes — SRS §3.8."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_permission
from core.response import created, success
from services import role_service

from schemas.role_schema import (
    BulkGrantSchema,
    ReplacePermissionsSchema,
    RoleCreateSchema,
    RoleUpdateSchema,
)

bp = Blueprint("roles", __name__)


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


@bp.get("")
@require_permission("role.read")
def list_roles():
    return success(role_service.list_roles())


# @bp.post("")
# @require_permission("role.create")
# def create_role():
#     body = _json()
#     role = role_service.create_new_role(
#         name=body.get("name"),
#         slug=body.get("slug"),
#         description=body.get("description"),
#         parent_role_id=body.get("parent_role_id"),
#         actor_id=g.current_user["id"],
#     )
#     return created(role, message="Role created.")


@bp.get("/<role_id>")
@require_permission("role.read")
def get_role(role_id):
    return success(role_service.get_role(role_id))


@bp.patch("/<role_id>")
@require_permission("role.update")
def update_role(role_id):
    return success(
        role_service.update_existing_role(
            role_id=role_id, updates=RoleUpdateSchema().load(_json()), actor_id=g.current_user["id"]
        )
    )


@bp.delete("/<role_id>")
@require_permission("role.delete")
def delete_role(role_id):
    role_service.delete_existing_role(role_id=role_id, actor_id=g.current_user["id"])
    return success(message="Role deleted.")


# ---------- Permissions ----------
@bp.get("/permissions/all")
@require_permission("role.read")
def list_permissions():
    module = request.args.get("module")
    return success(role_service.list_all_permissions(module=module))


@bp.post("/<role_id>/permissions")
@require_permission("role.update")
def grant_permission(role_id):
    body = _json()
    role_service.add_permission_to_role(
        role_id=role_id,
        permission_code=body.get("permission_code"),
        actor_id=g.current_user["id"],
    )
    return success(message="Permission granted.")


@bp.delete("/<role_id>/permissions/<permission_code>")
@require_permission("role.update")
def revoke_permission(role_id, permission_code):
    role_service.remove_permission_from_role(
        role_id=role_id,
        permission_code=permission_code,
        actor_id=g.current_user["id"],
    )
    return success(message="Permission revoked.")


# ---------- User ↔ Role ----------
@bp.post("/assign")
@require_permission("role.assign")
def assign_role():
    body = _json()
    role_service.assign_role_to_user(
        user_id=body.get("user_id"),
        role_id=body.get("role_id"),
        actor_id=g.current_user["id"],
    )
    roles = role_service.get_user_roles(body.get("user_id"))
    return success(roles,message="Role assigned.")


@bp.delete("/assign")
@require_permission("role.assign")
def revoke_role():
    body = _json()
    role_service.revoke_role_from_user(
        user_id=body.get("user_id"),
        role_id=body.get("role_id"),
        actor_id=g.current_user["id"],
    )
    return success(message="Role revoked.")


@bp.get("/user/<user_id>")
@require_permission("role.read")
def user_roles(user_id):
    return success(role_service.get_user_roles(user_id))


 #---------- create with permissions ----------
@bp.post("")
@require_permission("role.create")
def create_role():
    data = RoleCreateSchema().load(_json())
    role = role_service.create_new_role(
        name=data["name"],
        slug=data["slug"],
        description=data.get("description"),
        parent_role_id=data.get("parent_role_id"),
        actor_id=g.current_user["id"],
    )
    # Optionally grant initial permissions
    codes = data.get("permissions") or []
    if codes:
        role_service.bulk_grant_permissions(
            role_id=str(role["_id"]),
            permission_codes=codes,
            actor_id=g.current_user["id"],
        )
        role = role_service.get_role(str(role["_id"]))
    return created(role, message="Role created.")


# ---------- bulk grant ----------
@bp.post("/<role_id>/permissions/bulk")
@require_permission("role.update")
def bulk_grant(role_id):
    data = BulkGrantSchema().load(_json())
    result = role_service.bulk_grant_permissions(
        role_id=role_id,
        permission_codes=data["permission_codes"],
        actor_id=g.current_user["id"],
    )
    return success(result, message=f"Granted {result['added']} new permission(s).")


# ---------- bulk revoke ----------
@bp.delete("/<role_id>/permissions/bulk")
@require_permission("role.update")
def bulk_revoke(role_id):
    data = BulkGrantSchema().load(_json())
    result = role_service.bulk_revoke_permissions(
        role_id=role_id,
        permission_codes=data["permission_codes"],
        actor_id=g.current_user["id"],
    )
    return success(result, message=f"Revoked {result['removed']} permission(s).")


# ---------- replace all permissions ----------
@bp.put("/<role_id>/permissions")
@require_permission("role.update")
def replace_permissions(role_id):
    data = ReplacePermissionsSchema().load(_json())
    role = role_service.replace_role_permissions(
        role_id=role_id,
        permission_codes=data["permission_codes"],
        actor_id=g.current_user["id"],
    )
    return success(role, message="Role permissions replaced.")
