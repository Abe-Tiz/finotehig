"""
Domain-specific exception hierarchy.
Each exception carries an HTTP status code + stable error code.
"""

from typing import Any


class CatchyException(Exception):
    """Base application exception."""

    status_code = 500
    error_code = "internal_error"
    message = "An unexpected error occurred."

    def __init__(
        self,
        message: str | None = None,
        *,
        error_code: str | None = None,
        status_code: int | None = None,
        details: dict[str, Any] | None = None,
    ):
        super().__init__(message or self.message)
        if message:
            self.message = message
        if error_code:
            self.error_code = error_code
        if status_code:
            self.status_code = status_code
        self.details = details or {}

    def to_dict(self) -> dict[str, Any]:
        return {
            "error": {
                "code": self.error_code,
                "message": self.message,
                "details": self.details,
            }
        }


# ---------- 400 ----------
class ValidationError(CatchyException):
    status_code = 400
    error_code = "validation_error"
    message = "Invalid request payload."


class BadRequestError(CatchyException):
    status_code = 400
    error_code = "bad_request"
    message = "Bad request."


# ---------- 401 / 403 ----------
class AuthenticationError(CatchyException):
    status_code = 401
    error_code = "authentication_failed"
    message = "Authentication required."


class TokenExpiredError(AuthenticationError):
    error_code = "token_expired"
    message = "Token has expired."


class PermissionDeniedError(CatchyException):
    status_code = 403
    error_code = "permission_denied"
    message = "You do not have permission to perform this action."


# ---------- 404 ----------
class NotFoundError(CatchyException):
    status_code = 404
    error_code = "not_found"
    message = "Resource not found."


# ---------- 409 ----------
class ConflictError(CatchyException):
    status_code = 409
    error_code = "conflict"
    message = "Resource conflict."


class DuplicateError(ConflictError):
    error_code = "duplicate_resource"
    message = "Resource already exists."


# ---------- 422 ----------
class BusinessRuleError(CatchyException):
    status_code = 422
    error_code = "business_rule_violation"
    message = "Business rule violated."


# ---------- 429 ----------
class RateLimitError(CatchyException):
    status_code = 429
    error_code = "rate_limit_exceeded"
    message = "Too many requests. Try again later."


# ---------- Feature / Toggle ----------
class FeatureDisabledError(CatchyException):
    status_code = 503
    error_code = "feature_disabled"
    message = "This feature is currently disabled."


class PaymentsDisabledError(FeatureDisabledError):
    error_code = "payments_disabled"
    message = "Payments are currently disabled (Pilot Mode)."


# ---------- Immutability ----------
class ImmutableResourceError(CatchyException):
    status_code = 409
    error_code = "immutable_resource"
    message = "This resource is immutable and cannot be modified."


# ---------- AI Guardrails ----------
class AIHumanVerificationRequiredError(CatchyException):
    status_code = 422
    error_code = "ai_human_verification_required"
    message = "AI-generated content must be verified by a human lawyer."


    