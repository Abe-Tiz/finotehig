"""
Global exception → HTTP response mapping.
Registered on the Flask app in app.py.
"""

from werkzeug.exceptions import HTTPException
from marshmallow import ValidationError as MarshmallowValidationError
from pymongo.errors import DuplicateKeyError, PyMongoError

from core.exceptions import CatchyException, DuplicateError,ConflictError, ValidationError,PaymentsDisabledError
from core.logger import get_logger
from core.response import error

from core.payment_exceptions import AddisPayError

log = get_logger(__name__)


def register_error_handlers(app):
    """Attach all error handlers to the Flask app."""

    @app.errorhandler(CatchyException)
    def _handle_catchy(e: CatchyException):
        if e.status_code >= 500:
            log.exception("CatchyException: %s", e.message)
        else:
            log.warning("CatchyException: %s", e.message)
        return error(code=e.error_code, message=e.message, status=e.status_code, details=e.details)

    @app.errorhandler(MarshmallowValidationError)
    def _handle_marshmallow(e: MarshmallowValidationError):
        return error(
            code="validation_error",
            message="Request payload failed validation.",
            status=400,
            details={"fields": e.messages},
        )

    @app.errorhandler(DuplicateKeyError)
    def _handle_duplicate(e: DuplicateKeyError):
        # Mongo duplicate key → 409
        dup = DuplicateError("A record with these unique fields already exists.")
        return error(code=dup.error_code, message=dup.message, status=dup.status_code)

    @app.errorhandler(PyMongoError)
    def _handle_mongo(e: PyMongoError):
        log.exception("MongoDB error: %s", e)
        return error(
            code="database_error",
            message="A database error occurred.",
            status=500,
        )

    @app.errorhandler(HTTPException)
    def _handle_http(e: HTTPException):
        return error(
            code=e.name.lower().replace(" ", "_"),
            message=e.description,
            status=e.code or 500,
        )

    @app.errorhandler(Exception)
    def _handle_unexpected(e: Exception):
        log.exception("Unhandled exception: %s", e)
        return error(
            code="internal_error",
            message="An unexpected error occurred.",
            status=500,
        )



    @app.errorhandler(ConflictError)
    def handle_conflict_error(e):
        return error(
            code=e.error_code or "conflict_error",
            message=e.message,
            status=409 # 409 Conflict instead of 500
        )

    @app.errorhandler(ValidationError)
    def handle_validation_error(e):
        return error(
            code=e.error_code or "validation_error",
            message=e.message,
            status=400 #  400 Bad Request
        )    



    @app.errorhandler(AddisPayError)
    def handle_addispay_error_exception(e):
        log.warning(f"AddisPay Error: {e.code} - {e.message}")
        return {
            "success": False,
            "error": {
                "code": e.code,
                "message": e.message
            }
        }, e.status_code  

    
    @app.errorhandler(PaymentsDisabledError)
    def handle_payments_disabled(e):
        log.warning(f"Blocked Payment Attempt: {e.message}")
        return error(
            code=e.error_code,
            message=e.message,
            status=e.status_code
        )  