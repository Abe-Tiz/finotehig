"""Settings routes — SRS §3.9."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import success
from services import settings_service, payment_toggle_service

bp = Blueprint("settings", __name__)


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


# ==================================================================
#  SYSTEM ROUTES (MUST BE ABOVE /<path:key>)
# ==================================================================
@bp.get("/system/toggle")
def get_payment_toggle():
    """Fetch the current state of the global payment toggle and pilot mode."""
    return success(payment_toggle_service.get_toggle_state())


@bp.put("/system/toggle")
@require_permission("payment_toggle.update")
def update_payment_toggle():
    """Turn payments ON (Live) or OFF (Pilot Mode)."""
    body = _json()
    enabled = body.get("enabled")
    reason = body.get("reason", "Admin toggled payment switch")
    
    if enabled is None:
        raise ValidationError("'enabled' field is required.")

    result = settings_service.update_setting(
        key="payment_toggle:global",
        value=enabled,
        category="payment",
        data_type="bool",
        description=reason,
        actor_id=g.current_user["id"],
    )
    status_text = "ENABLED" if enabled else "DISABLED (Pilot Mode)"
    return success(result, message=f"Payments are now {status_text}.")


# ==================================================================
# Generic Settings Routes
# ==================================================================
@bp.get("")
@require_permission("setting.read")
def list_settings():
    category = request.args.get("category")
    return success(settings_service.get_all(category=category))


@bp.get("/<path:key>")
def get_setting(key):
    if key in ("payment_toggle:global", "payment_toggle"):
        return success(settings_service.get_one("payment_toggle:global"))

    @require_permission("setting.read")
    def _inner():
        return success(settings_service.get_one(key))

    return _inner()


@bp.put("/<path:key>")
@require_permission("setting.update")
def upsert_setting(key):
    body = _json()
    doc = settings_service.update_setting(
        key=key,
        value=body.get("value"),
        category=body.get("category", "general"),
        data_type=body.get("data_type", "string"),
        description=body.get("description"),
        actor_id=g.current_user["id"],
    )
    return success(doc, message="Setting saved.")


@bp.delete("/<path:key>")
@require_permission("setting.update")
def delete_setting(key):
    settings_service.remove_setting(key=key, actor_id=g.current_user["id"])
    return success(message="Setting deleted.")