"""User routes — SRS §3.7."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import paginated, success
from services import user_service
from schemas.role_schema import AdminUserCreateSchema

import re
from core.database import get_collection
from core.collections import Collections
from core.pagination import parse_pagination_args
from core.logger import get_logger

log = get_logger(__name__)


bp = Blueprint("users", __name__)


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body

@bp.get("/lawyer/customers")
@require_permission("case.create")
def list_customers_for_lawyer():
    """
    Lightweight customer list for lawyer pickers.
    Returns only id, full_name, email, phone, status.

    Permission: case.create (which lawyers have).
    """


    log.info("[lawyer-customers] called by user=%s", g.current_user.get("id"))

    page, page_size = parse_pagination_args(request.args)
    q = {"user_type": "customer", "deleted_at": None}

    search = (request.args.get("q") or "").strip()
    if search:
        pattern = re.compile(re.escape(search), re.IGNORECASE)
        q["$or"] = [
            {"full_name": pattern},
            {"email": pattern},
            {"phone": pattern},
        ]

    col = get_collection(Collections.USERS)
    total = col.count_documents(q)
    log.info("[lawyer-customers] query=%s total=%d", q, total)

    cursor = (
        col.find(q, {"full_name": 1, "email": 1, "phone": 1, "status": 1})
        .sort("full_name", 1)
        .skip((page - 1) * page_size)
        .limit(page_size)
    )

    items = [
        {
            "id": str(u["_id"]),
            "full_name": u.get("full_name"),
            "email": u.get("email"),
            "phone": u.get("phone"),
            "status": u.get("status"),
        }
        for u in cursor
    ]

    log.info("[lawyer-customers] returning %d items", len(items))

    total_pages = max(1, -(-total // page_size))
    return success(items, meta={
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_prev": page > 1,
        }
    })


# ---------- Self ----------
@bp.get("/me")
@require_authentication
def me():
    return success(user_service.get_profile(g.current_user["id"]))


@bp.patch("/me")
@require_authentication
def update_me():
    return success(user_service.update_profile(g.current_user["id"], _json()))

@bp.get("/me/permissions")
@require_authentication
def my_effective_permissions():
    """
    Return the caller's own permission set (fresh from DB).
    Used by useFreshPermissions to detect role/permission changes
    after login, without requiring the 'user.read' permission.
    """
    return success(
        user_service.get_user_effective_permissions(user_id=g.current_user["id"])
    )


# ---------- Admin ----------
@bp.get("")
@require_permission("user.read")
def list_users():
    page, page_size = parse_pagination_args(request.args)
    user_type = request.args.get("user_type")
    status = request.args.get("status")
    search = request.args.get("search")
    result = user_service.admin_list_users(
        page=page, page_size=page_size, user_type=user_type, status=status, search=search
    )
    return paginated(
        result["items"],
        page=result["page"],
        page_size=result["page_size"],
        total=result["total"],
    )


@bp.get("/<user_id>")
@require_permission("user.read")
def get_user(user_id):
    return success(user_service.admin_get_user(user_id))


@bp.patch("/<user_id>")
@require_permission("user.update")
def update_user(user_id):
    return success(user_service.admin_update_user(user_id, _json(), actor_id=g.current_user["id"]))


@bp.post("/<user_id>/status")
@require_permission("user.suspend")
def change_status(user_id):
    body = _json()
    user_service.admin_change_status(
        user_id=user_id, 
        status=body.get("status"), 
        reason=body.get("reason"),
        actor_id=g.current_user["id"]
    )
    return success(message="Status updated.")


@bp.delete("/<user_id>")
@require_permission("user.delete")
def delete_user(user_id):
    user_service.admin_delete_user(user_id, actor_id=g.current_user["id"])
    return success(message="User deactivated.")


@bp.post("")
@require_permission("user.create")
def admin_create():
    data = AdminUserCreateSchema().load(_json())
    result = user_service.admin_create_user(
        email=data["email"],
        phone=data["phone"],
        password=data["password"],
        full_name=data["full_name"],
        user_type=data["user_type"],
        role_slugs=data.get("role_slugs") or None,
        role_ids=data.get("role_ids") or None,
        actor_id=g.current_user["id"],
    )
    # return created(result, message="User created.")
    return success(result, message="User created.", status=201)


@bp.get("/<user_id>/permissions")
@require_permission("user.read")
def get_effective_permissions(user_id):
    return success(user_service.get_user_effective_permissions(user_id=user_id))
