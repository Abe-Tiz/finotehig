"""Merge the module registry defaults with all matching overrides."""

from __future__ import annotations

from models.ai_module_config import find_override
from services.ai.module_registry import REGISTRY


def _chain_for(user: dict) -> list[tuple[str, object]]:
    role = (user.get("primary_role")
            or (user.get("roles") or ["customer"])[0])
    return [
        ("global", None),
        ("role",   role),
        ("org",    str(user["org_id"]) if user.get("org_id") else None),
        ("user",   str(user["id"])),
    ]


def resolve_config(module_key: str, user: dict) -> dict:
    """Return the effective config + 'enabled' for a user."""
    spec = REGISTRY.get(module_key)
    if not spec:
        return {"enabled": False, "reason": f"unknown_module:{module_key}"}

    merged = dict(spec["default_config"])
    enabled = True                    # default on, unless an override turns it off

    for scope_type, scope_id in _chain_for(user):
        if scope_id is None:
            row = find_override(module_key, scope_type, None)
        else:
            row = find_override(module_key, scope_type, scope_id)
        if not row:
            continue
        if "enabled" in row:
            enabled = bool(row["enabled"])
        merged.update(row.get("config") or {})

    merged["enabled"] = enabled
    return merged


def effective_config_map(user: dict, module_keys: list[str] | None = None) -> dict:
    keys = module_keys or list(REGISTRY.keys())
    return {k: resolve_config(k, user) for k in keys}