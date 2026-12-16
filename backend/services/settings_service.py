from __future__ import annotations
import json
from bson import ObjectId
from core.audit import write_audit
from core.exceptions import NotFoundError, ValidationError
from core.logger import get_logger
from models.setting import (
    SETTING_CATEGORIES, delete_setting, get_setting, 
    list_settings, upsert_setting
)
#  Import the toggle service
from services import payment_toggle_service

log = get_logger(__name__)

def get_all(category: str | None = None) -> list[dict]:
    return list_settings(category=category)

def get_one(key: str):
    if key in ("payment_toggle:global", "payment_toggle"):
        enabled = payment_toggle_service.is_payments_enabled()
        return {
            "key": "payment_toggle:global",
            "scope": "global",
            "value": enabled,
            "global": enabled,
            "pilot_mode": not enabled,
        }
    val = get_setting(key)
    if val is None:
        raise NotFoundError(f"Setting '{key}' not found.")
    return {"key": key, "value": val}

def update_setting(*, key: str, value, category: str, data_type: str = "string", description: str | None = None, actor_id: str) -> dict:
    if not isinstance(key, str) or not key.strip() or len(key) > 200:
        raise ValidationError("Setting key must be a non-empty string up to 200 characters.")
    if key == "consultation_webrtc_token_ttl_seconds":
        raise ValidationError("WebRTC token lifetime cannot be changed until a token provider is configured.")
    if category not in SETTING_CATEGORIES:
        raise ValidationError(f"Invalid category: {category}")
    if data_type not in ("string", "int", "bool", "json"):
        raise ValidationError(f"Invalid data_type: {data_type}")

    if data_type == "string" and not isinstance(value, str):
        raise ValidationError("This setting requires a text value.")
    if data_type == "int" and (isinstance(value, bool) or not isinstance(value, int)):
        raise ValidationError("This setting requires a whole number.")
    if data_type == "bool" and not isinstance(value, bool):
        raise ValidationError("This setting requires a true or false value.")
    if data_type == "json":
        try:
            json.dumps(value, allow_nan=False)
        except (TypeError, ValueError):
            raise ValidationError("This setting requires a valid JSON value.")

    if key == "default_language" and value not in ("en", "am"):
        raise ValidationError("default_language must be 'en' or 'am'.")
    if key == "supported_languages" and (
        not isinstance(value, list) or not value or any(language not in ("en", "am") for language in value)
    ):
        raise ValidationError("supported_languages must be a non-empty list containing only 'en' and 'am'.")
    if key == "notify_channels":
        allowed_channels = {"in_app", "email", "sms", "telegram"}
        if not isinstance(value, list) or not value or any(channel not in allowed_channels for channel in value):
            raise ValidationError("notify_channels must be a non-empty list of in_app, email, sms, or telegram.")
    if key == "document_allowed_types":
        allowed_types = {"pdf", "docx", "jpg", "jpeg", "png"}
        if not isinstance(value, list) or not value or any(
            not isinstance(extension, str) or extension.strip().lower().lstrip(".") not in allowed_types
            for extension in value
        ):
            raise ValidationError("document_allowed_types must be a non-empty list chosen from pdf, docx, jpg, jpeg, png.")
    if key == "contact_email" and value and ("@" not in value or value.startswith("@") or value.endswith("@")):
        raise ValidationError("contact_email must be a valid email address or empty.")
    if key in {"social_facebook", "social_twitter", "social_linkedin", "social_youtube"} and value:
        if not value.startswith(("https://", "http://")):
            raise ValidationError(f"{key} must be an HTTP or HTTPS URL.")
    if key == "currency" and (not isinstance(value, str) or len(value) != 3 or not value.isascii() or not value.isalpha()):
        raise ValidationError("currency must be a three-letter ISO currency code.")
    if key == "currency":
        value = value.upper()
    if key == "vat_rate" and (
        isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= 1
    ):
        raise ValidationError("vat_rate must be a number between 0 and 1.")
    integer_limits = {
        "notify_appointment_reminder_hours": (1, 720),
        "appointment_min_notice_hours": (0, 720),
        "appointment_cancel_window_hours": (0, 720),
        "document_max_size_mb": (1, 500),
        "search_default_radius_km": (1, 200),
        "search_max_radius_km": (1, 500),
        "consultation_max_chat_messages": (1, 1_000_000),
        "consultation_webrtc_token_ttl_seconds": (60, 86_400),
        "lawyer_service_radius_default_km": (0, 200),
    }
    if key in integer_limits:
        minimum, maximum = integer_limits[key]
        if isinstance(value, bool) or not isinstance(value, int) or not minimum <= value <= maximum:
            raise ValidationError(f"{key} must be a whole number between {minimum} and {maximum}.")
    if key == "search_privacy_jitter_km" and (
        isinstance(value, bool) or not isinstance(value, (int, float)) or not 0.1 <= value <= 20
    ):
        raise ValidationError("search_privacy_jitter_km must be between 0.1 and 20 km.")
    if key == "search_default_radius_km":
        max_radius = get_setting("search_max_radius_km", 100)
        if value > max_radius:
            raise ValidationError("Default search radius cannot exceed the maximum search radius.")
    if key == "search_max_radius_km":
        default_radius = get_setting("search_default_radius_km", 10)
        if value < default_radius:
            raise ValidationError("Maximum search radius cannot be lower than the default radius.")

    # INTERCEPT: Route payment toggle updates to the toggle service
    if key == "payment_toggle:global":
        payment_toggle_service.set_toggle(
            scope=payment_toggle_service.SCOPE_GLOBAL,
            enabled=value,
            changed_by=actor_id,
            reason=description or "Updated via Admin Settings",
        )
        return {"key": key, "value": value}

    before = get_setting(key)
    doc = upsert_setting(
        key=key, value=value, category=category, data_type=data_type,
        description=description, updated_by=ObjectId(actor_id),
    )
    write_audit(
        module="setting", action="updated", entity_type="setting",
        entity_id=doc["_id"], before_state={"value": before},
        after_state={"value": value}, actor_id=ObjectId(actor_id),
    )
    return doc

def remove_setting(*, key: str, actor_id: str) -> None:
    if get_setting(key) is None:
        raise NotFoundError(f"Setting '{key}' not found.")
    delete_setting(key)
    write_audit(module="setting", action="deleted", entity_type="setting", entity_id=None, before_state={"key": key}, actor_id=ObjectId(actor_id))

