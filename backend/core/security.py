"""
Security primitives: password hashing, JWT issue/verify, MFA (TOTP), token helpers.
"""

from __future__ import annotations

import secrets
from datetime import datetime, timezone, timedelta
from typing import Any

import bcrypt
import pyotp
import jwt
from flask import current_app

from core.exceptions import AuthenticationError, TokenExpiredError


# ------------------------------------------------------------------
# Password hashing — bcrypt (SRS FR-60/FR-65)
# ------------------------------------------------------------------
def hash_password(plain: str, rounds: int | None = None) -> str:
    rounds = rounds or current_app.config["BCRYPT_ROUNDS"]
    salt = bcrypt.gensalt(rounds=rounds)
    return bcrypt.hashpw(plain.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


# ------------------------------------------------------------------
# JWT — access + refresh tokens
# ------------------------------------------------------------------
def _jwt_secret() -> str:
    return current_app.config["JWT_SECRET_KEY"]


def _jwt_algorithm() -> str:
    return "HS256"


def create_access_token(
    *,
    user_id: str,
    roles: list[str],
    permissions: list[str] | None = None,
    extra: dict[str, Any] | None = None,
) -> str:
    now = datetime.now(timezone.utc)
    exp = now + current_app.config["JWT_ACCESS_TOKEN_EXPIRES"]
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
        "type": "access",
        "roles": roles,
        "permissions": permissions or [],
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, _jwt_secret(), algorithm=_jwt_algorithm())


def create_refresh_token(*, user_id: str) -> str:
    now = datetime.now(timezone.utc)
    exp = now + current_app.config["JWT_REFRESH_TOKEN_EXPIRES"]
    payload = {
        "sub": str(user_id),
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
        "type": "refresh",
        "jti": secrets.token_urlsafe(16),
    }
    return jwt.encode(payload, _jwt_secret(), algorithm=_jwt_algorithm())


def decode_token(token: str, *, expected_type: str | None = None) -> dict[str, Any]:
    try:
        payload = jwt.decode(token, _jwt_secret(), algorithms=[_jwt_algorithm()])
    except jwt.ExpiredSignatureError as e:
        raise TokenExpiredError() from e
    except jwt.InvalidTokenError as e:
        raise AuthenticationError("Invalid token.") from e

    if expected_type and payload.get("type") != expected_type:
        raise AuthenticationError(f"Expected {expected_type} token.")
    return payload


# ------------------------------------------------------------------
# MFA (TOTP) — SRS FR-65
# ------------------------------------------------------------------
def generate_mfa_secret() -> str:
    return pyotp.random_base32()


def generate_mfa_uri(secret: str, email: str, issuer: str = "Catchy Finote-hig") -> str:
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name=issuer)


def verify_mfa_code(secret: str, code: str, valid_window: int = 1) -> bool:
    if not secret or not code:
        return False
    return pyotp.TOTP(secret).verify(code, valid_window=valid_window)


# ------------------------------------------------------------------
# Misc helpers
# ------------------------------------------------------------------
def constant_time_compare(a: str, b: str) -> bool:
    return secrets.compare_digest(a, b)


def generate_secure_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def password_reset_expiry(minutes: int = 30) -> datetime:
    return datetime.now(timezone.utc) + timedelta(minutes=minutes)