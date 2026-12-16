"""Admin CRUD over AI module configs."""

from flask import Blueprint, g, request
from core.exceptions import NotFoundError, ValidationError
from core.permissions import require_permission
from core.response import success
from models.ai_module_config import (
    all_overrides, delete_override, list_visible_overrides, upsert_override,
)
from services.ai.config_resolver import resolve_config
from services.ai.module_registry import REGISTRY, validate_config


bp = Blueprint("ai_modules_admin", __name__)

ALLOWED_SCOPES = {"global", "role", "org", "user"}
ALLOWED_ROLES = {"lawyer", "customer", "admin"}


def _json():
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


def _validate_scope(scope_type: str, scope_id):
    if scope_type not in ALLOWED_SCOPES:
        raise ValidationError(f"scope_type must be one of {ALLOWED_SCOPES}")
    if scope_type == "global" and scope_id not in (None, ""):
        raise ValidationError("global scope must have scope_id = null")
    if scope_type == "role" and scope_id not in ALLOWED_ROLES:
        raise ValidationError(f"role scope_id must be one of {ALLOWED_ROLES}")
    if scope_type in ("org", "user") and not scope_id:
        raise ValidationError(f"{scope_type} scope requires a scope_id")


# ──────────────────────────────────────────────────────────────
# List all modules merged for a target scope
# ──────────────────────────────────────────────────────────────
@bp.get("/admin/ai/modules")
@require_permission("admin.ai.manage")
def list_modules_admin():
    scope_type = request.args.get("scope_type", "global")
    scope_id = request.args.get("scope_id") or None
    _validate_scope(scope_type, scope_id)

    # Build a fake user object for the resolver
    fake_user = {
        "id": scope_id if scope_type == "user" else str(g.current_user["id"]),
        "primary_role": scope_id if scope_type == "role" else "lawyer",
        "org_id": scope_id if scope_type == "org" else None,
        "roles": ["admin"],
    }
    resolved = {k: resolve_config(k, fake_user) for k in REGISTRY}

    items = []
    for key, spec in REGISTRY.items():
        items.append({
            "key": key,
            "label": spec["label"],
            "description": spec["description"],
            "allowed_roles": spec["allowed_roles"],
            "required_permission": spec["required_permission"],
            "resolved": resolved[key],
            "schema": spec["config_schema"],
        })
    return success({
        "scope": {"type": scope_type, "id": scope_id},
        "modules": items,
    })


# ──────────────────────────────────────────────────────────────
# Upsert a scoped override
# ──────────────────────────────────────────────────────────────
@bp.patch("/admin/ai/modules/<module_key>")
@require_permission("admin.ai.manage")
def patch_module(module_key: str):
    if module_key not in REGISTRY:
        raise NotFoundError("Unknown module.")
    data = _json()

    scope_type = data.get("scope_type", "global")
    scope_id = data.get("scope_id") or None
    _validate_scope(scope_type, scope_id)

    enabled = data.get("enabled")
    if enabled is not None and not isinstance(enabled, bool):
        raise ValidationError("'enabled' must be a boolean.")

    config = data.get("config")
    if config is not None:
        if not isinstance(config, dict):
            raise ValidationError("'config' must be an object.")
        config = validate_config(module_key, config)

    row = upsert_override(
        module_key=module_key,
        scope_type=scope_type,
        scope_id=scope_id,
        enabled=enabled,
        config=config,
        actor_id=g.current_user["id"],
    )
    row["_id"] = str(row["_id"])
    return success(row, message="Override saved.")


# ──────────────────────────────────────────────────────────────
# Delete an override (revert to fallback)
# ──────────────────────────────────────────────────────────────
@bp.delete("/admin/ai/modules/<module_key>")
@require_permission("admin.ai.manage")
def reset_module(module_key: str):
    scope_type = request.args.get("scope_type", "global")
    scope_id = request.args.get("scope_id") or None
    _validate_scope(scope_type, scope_id)
    deleted = delete_override(module_key, scope_type, scope_id)
    return success({"deleted": deleted})


# ──────────────────────────────────────────────────────────────
# Full overrides table (debug view)
# ──────────────────────────────────────────────────────────────
@bp.get("/admin/ai/overrides")
@require_permission("admin.ai.manage")
def list_overrides():
    rows = all_overrides()
    for r in rows:
        r["_id"] = str(r["_id"])
        if r.get("updated_by"):
            r["updated_by"] = str(r["updated_by"])
    return success(rows)