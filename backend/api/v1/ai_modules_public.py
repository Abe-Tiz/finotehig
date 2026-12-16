"""Public (self-service) AI modules endpoint — powers the menu."""

from flask import Blueprint, g
from core.permissions import require_authentication
from core.response import success
from services.ai.config_resolver import resolve_config
from services.ai.module_registry import modules_for_role, REGISTRY


bp = Blueprint("ai_modules_public", __name__)


@bp.get("/ai/modules")
@require_authentication
def list_my_modules():
    role = (g.current_user.get("primary_role")
            or (g.current_user.get("roles") or ["customer"])[0])

    out = []
    for spec in modules_for_role(role):
        cfg = resolve_config(spec["key"], g.current_user)
        if not cfg.get("enabled"):
            continue
        out.append({
            "key":         spec["key"],
            "label":       spec["label"],
            "description": spec["description"],
            "icon":        spec["icon"],
        })
    return success({"role": role, "modules": out})


@bp.get("/ai/modules/<module_key>/config")
@require_authentication
def get_module_config(module_key):
    if module_key not in REGISTRY:
        from core.exceptions import NotFoundError
        raise NotFoundError("Unknown module.")
    role = (g.current_user.get("primary_role")
            or (g.current_user.get("roles") or ["customer"])[0])
    if role not in REGISTRY[module_key]["allowed_roles"]:
        from core.exceptions import PermissionDeniedError
        raise PermissionDeniedError("Not available for your role.")
    # Return only safe, UI-facing keys — never the full server config
    cfg = resolve_config(module_key, g.current_user)
    safe = {
        "enabled": cfg.get("enabled"),
        "answer_style": cfg.get("answer_style"),
        "output_language": cfg.get("output_language"),
        "max_top_k": cfg.get("max_top_k"),
        "default_top_k": cfg.get("default_top_k"),
    }
    return success({"key": module_key, "config": safe})