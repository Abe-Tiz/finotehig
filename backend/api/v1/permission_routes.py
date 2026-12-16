"""
Permission management routes — SRS §3.8 (FR-68, FR-69).
Custom permissions can be created, edited, and deleted by admins.
"""

from flask import Blueprint, g, request
from bson import ObjectId

from core.exceptions import (
    BusinessRuleError,
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from core.audit import write_audit
from core.permissions import require_permission, require_authentication
from core.response import created, success
from schemas.role_schema import PermissionCreateSchema, PermissionUpdateSchema
from models.permission import (
    create_permission,
    find_permission_by_code,
    find_permission_by_id,
    list_permissions,
    soft_delete_permission,
    update_permission,
)
from models.role_permission import list_roles_for_permission

bp = Blueprint("permissions", __name__)


# ─────────────────────────────────────────────────────────────────────
# Canonical registry — single source of truth
# Update this whenever you add a new protected route.
# ─────────────────────────────────────────────────────────────────────
CANONICAL_PERMISSIONS = {
    "user":             ["create", "read", "update", "delete", "suspend"],
    "role":             ["create", "read", "update", "delete", "assign"],
    "permission":       ["create", "read", "update", "delete"],
    "case":             ["create", "read", "update", "delete"],
    "appointment":      ["create", "read", "update", "delete"],
    "document":         ["create", "read", "update", "delete"],
    "consultation":     ["create", "read", "update"],
    "invoice":          ["create", "read", "void"],
    "payment":          ["create", "read", "refund"],
    "wallet":           ["read", "topup", "adjust", "freeze"],
    "withdrawal":       ["create", "read", "approve"],
    "loyalty":          ["read", "redeem", "config"],
    "rating":           ["create", "read", "update", "reply", "report", "moderate"],
    "course":           ["create", "read", "update", "enroll"],
    "credential":       ["create", "read", "update", "verify"],
    "service_offering": ["create", "read", "update", "delete"],
    "service_request":  ["create", "read", "update"],
    "event":            ["create", "read", "update", "register"],
    "media":            ["create", "read", "update", "bookmark",
                         "category.create", "category.update", "category.delete"],
    "ai":               ["analyze", "ask", "draft", "read", "verify", "ingest"],
    "payment_toggle":   ["read", "update"],
    "setting":          ["read", "update"],
    "audit":            ["read"],
    "kyc":              ["read", "approve", "reject"],
}


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


def _validate_permission_payload(module: str, action: str, code: str) -> None:
    """
    Enforce that the (module, action, code) triple is canonical.

    Rules:
      1. module must be a known top-level module
      2. action must be valid for that module
      3. code must equal "<module>.<action>"
    """
    module = (module or "").strip()
    action = (action or "").strip()
    code = (code or "").strip()

    if not module:
        raise ValidationError("Module is required.")
    if not action:
        raise ValidationError("Action is required.")
    if not code:
        raise ValidationError("Code is required.")

    if module not in CANONICAL_PERMISSIONS:
        raise ValidationError(
            "Unknown module '{}'. Must be one of: {}.".format(
                module, ", ".join(sorted(CANONICAL_PERMISSIONS.keys()))
            )
        )

    if action not in CANONICAL_PERMISSIONS[module]:
        raise ValidationError(
            "Invalid action '{}' for module '{}'. Allowed: {}.".format(
                action, module, ", ".join(CANONICAL_PERMISSIONS[module])
            )
        )

    expected_code = f"{module}.{action}"
    if code != expected_code:
        raise ValidationError(
            f"Code must be '{expected_code}' (module + '.' + action)."
        )


# ─────────────────────────────────────────────────────────────────────
# Canonical modules — for the permission editor dropdowns
# ─────────────────────────────────────────────────────────────────────
@bp.get("/modules")
@require_authentication
def list_modules():
    """Return the canonical module → actions map for the permission editor."""
    modules = [
        {"module": mod, "actions": acts}
        for mod, acts in sorted(CANONICAL_PERMISSIONS.items())
    ]
    return success({"modules": modules})


# ─────────────────────────────────────────────────────────────────────
# List
# ─────────────────────────────────────────────────────────────────────
@bp.get("")
@require_permission("permission.read")
def list_all():
    return success(list_permissions(
        module=request.args.get("module"),
        source=request.args.get("source"),
        search=request.args.get("search"),
    ))


@bp.get("/<permission_id>")
@require_permission("permission.read")
def get_one(permission_id):
    p = find_permission_by_id(permission_id)
    if not p:
        raise NotFoundError("Permission not found.")
    p["_id"] = str(p["_id"])
    return success(p)


@bp.get("/<permission_id>/roles")
@require_permission("permission.read")
def list_roles_using(permission_id):
    """Which roles currently use this permission?"""
    from models.role import roles_col
    p = find_permission_by_id(permission_id)
    if not p:
        raise NotFoundError("Permission not found.")
    role_ids = list_roles_for_permission(permission_id)
    roles = list(roles_col().find({"_id": {"$in": role_ids}}))
    return success([
        {"id": str(r["_id"]), "slug": r["slug"], "name": r["name"]}
        for r in roles
    ])


# ─────────────────────────────────────────────────────────────────────
# Create custom permission — with canonical validation
# ─────────────────────────────────────────────────────────────────────
@bp.post("")
@require_permission("permission.create")
def create_new():
    data = PermissionCreateSchema().load(_json())

    # ── 1. Validate module + action + code against the canonical registry
    _validate_permission_payload(
        module=data.get("module", ""),
        action=data.get("action", ""),
        code=data.get("code", ""),
    )

    # ── 2. Reject duplicates
    if find_permission_by_code(data["code"]):
        raise BusinessRuleError(f"Permission code already exists: {data['code']}")

    # ── 3. Persist
    doc = create_permission(
        code=data["code"],
        module=data["module"],
        action=data["action"],
        description=data.get("description"),
        source="custom",
        created_by=g.current_user["id"],
    )

    write_audit(
        module="permission",
        action="created",
        entity_type="permission",
        entity_id=doc["_id"],
        after_state={
            "code": doc["code"],
            "module": doc["module"],
            "action": doc["action"],
        },
        actor_id=ObjectId(g.current_user["id"]),
    )

    doc["_id"] = str(doc["_id"])
    return created(doc, message="Permission created.")


# ─────────────────────────────────────────────────────────────────────
# Update — re-validate if module/action/code change
# ─────────────────────────────────────────────────────────────────────
@bp.patch("/<permission_id>")
@require_permission("permission.update")
def update_existing(permission_id):
    p = find_permission_by_id(permission_id)
    if not p:
        raise NotFoundError("Permission not found.")

    data = PermissionUpdateSchema().load(_json(), partial=True)

    # Determine the effective module/action/code after this update
    effective_module = data.get("module", p.get("module"))
    effective_action = data.get("action", p.get("action"))
    effective_code = data.get("code", p.get("code"))

    # Seeded permissions cannot change module/action/code
    if p.get("source") == "seed":
        if any(k in data for k in ("module", "action", "code")):
            raise PermissionDeniedError(
                "Seeded permissions cannot have module/action/code changed."
            )
    else:
        # Custom permissions: enforce canonical rules on the effective values
        _validate_permission_payload(
            module=effective_module,
            action=effective_action,
            code=effective_code,
        )

        # If code is changing, ensure the new code doesn't already exist
        if effective_code != p.get("code"):
            if find_permission_by_code(effective_code):
                raise BusinessRuleError(
                    f"Permission code already exists: {effective_code}"
                )

    updated = update_permission(permission_id, data)

    write_audit(
        module="permission",
        action="updated",
        entity_type="permission",
        entity_id=p["_id"],
        before_state={
            "code": p.get("code"),
            "module": p.get("module"),
            "action": p.get("action"),
            "description": p.get("description"),
        },
        after_state=data,
        actor_id=ObjectId(g.current_user["id"]),
    )

    updated["_id"] = str(updated["_id"])
    return success(updated)


# ─────────────────────────────────────────────────────────────────────
# Delete (only custom)
# ─────────────────────────────────────────────────────────────────────
@bp.delete("/<permission_id>")
@require_permission("permission.delete")
def delete_one(permission_id):
    p = find_permission_by_id(permission_id)
    if not p:
        raise NotFoundError("Permission not found.")
    if p.get("source") == "seed":
        raise PermissionDeniedError("Seeded permissions cannot be deleted.")

    # Check if still in use
    role_ids = list_roles_for_permission(permission_id)
    if role_ids:
        raise BusinessRuleError(
            f"Permission is still used by {len(role_ids)} role(s). Revoke first."
        )

    soft_delete_permission(permission_id)

    write_audit(
        module="permission",
        action="deleted",
        entity_type="permission",
        entity_id=p["_id"],
        before_state={"code": p["code"]},
        actor_id=ObjectId(g.current_user["id"]),
    )

    return success(message="Permission deleted.")