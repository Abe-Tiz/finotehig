"""Auth routes — SRS §3.7 (FR-60, FR-65, FR-66)."""

from flask import Blueprint, request,current_app

from core.exceptions import AuthenticationError, ValidationError
from core.logger import get_logger
from core.permissions import require_authentication
from core.response import created, success
from services import auth_service

bp = Blueprint("auth", __name__)
log = get_logger(__name__)


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


@bp.post("/register")
def register():
    body = _json()
    for f in ("email", "phone", "password", "full_name", "user_type"):
        if not body.get(f):
            raise ValidationError(f"'{f}' is required.")
    result = auth_service.register(
        email=body["email"],
        phone=body["phone"],
        password=body["password"],
        full_name=body["full_name"],
        user_type=body["user_type"],
        preferred_language=body.get("preferred_language", "en"),
    )
    return created(result, message="Registration successful.")


@bp.post("/login")
def login():
    limiter = getattr(current_app, "limiter", None)
    if limiter:
        try:
            limiter.limit("10 per minute")(lambda: None)()
        except Exception:
            pass
    body = _json()
    # body = _json()
    identifier = body.get("identifier") or body.get("email") or body.get("phone")
    password = body.get("password")
    if not identifier or not password:
        raise ValidationError("'identifier' and 'password' are required.")
    try:
        result = auth_service.login(
            identifier=identifier,
            password=password,
            mfa_code=body.get("mfa_code"),
        )
    except AuthenticationError:
        # Never include the submitted identifier or credentials in auth logs.
        log.warning("Authentication failed", extra={"action": "auth_login_failed"})
        raise
    return success(result, message="Login successful.")


@bp.post("/refresh")
def refresh():
    body = _json()
    token = body.get("refresh_token")
    if not token:
        raise ValidationError("'refresh_token' is required.")
    return success(auth_service.refresh(token))


@bp.post("/logout")
@require_authentication
def logout():
    from flask import g
    auth_service.logout(g.current_user["id"])
    return success(message="Logged out.")


@bp.post("/password/forgot")
def forgot_password():
    body = _json()
    identifier = body.get("identifier")
    if not identifier:
        raise ValidationError("'identifier' is required.")
    return success(auth_service.request_password_reset(identifier))


@bp.post("/password/reset")
def reset_password():
    body = _json()
    if not body.get("token") or not body.get("new_password"):
        raise ValidationError("'token' and 'new_password' are required.")
    auth_service.confirm_password_reset(
        token=body["token"], new_password=body["new_password"]
    )
    return success(message="Password reset successful.")


@bp.post("/password/change")
@require_authentication
def change_password():
    from flask import g
    body = _json()
    auth_service.change_password(
        user_id=g.current_user["id"],
        old_password=body.get("old_password", ""),
        new_password=body.get("new_password", ""),
    )
    return success(message="Password changed.")


@bp.post("/mfa/enable")
@require_authentication
def mfa_enable():
    from flask import g
    return success(auth_service.enable_mfa(user_id=g.current_user["id"]))


@bp.post("/mfa/verify")
@require_authentication
def mfa_verify():
    from flask import g
    body = _json()
    if not body.get("code"):
        raise ValidationError("'code' is required.")
    auth_service.verify_and_activate_mfa(user_id=g.current_user["id"], code=body["code"])
    return success(message="MFA enabled.")


@bp.post("/mfa/disable")
@require_authentication
def mfa_disable():
    from flask import g
    auth_service.disable_mfa(user_id=g.current_user["id"])
    return success(message="MFA disabled.")
