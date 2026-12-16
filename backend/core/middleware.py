"""
Request middleware:
- Extracts & verifies JWT from Authorization header.
- Populates g.current_user = {"id", "roles", "permissions", "user_type"}.
- Stores g.auth_error (the ORIGINAL exception) so @require_* decorators
  in core/permissions.py can re-raise it verbatim.
- Does NOT reject anonymous requests — that's the decorator's job.
"""

from __future__ import annotations

from flask import g, request

from core.exceptions import AuthenticationError, TokenExpiredError
from core.logger import get_logger
from core.security import decode_token

log = get_logger(__name__)


def _extract_bearer_token() -> str | None:
    header = request.headers.get("Authorization", "")
    if not header:
        return None
    parts = header.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return parts[1]


def load_current_user() -> None:
    """
    Attach g.current_user if a valid access token is present.

    If the token was supplied but failed to decode (expired, malformed,
    wrong type), we store the ORIGINAL exception on g.auth_error so the
    RBAC decorators can re-raise it with the correct error code
    (e.g. token_expired) instead of a generic authentication_failed.
    """
    g.current_user = None
    g.auth_error = None

    token = _extract_bearer_token()
    if not token:
        # No Authorization header at all — anonymous request, not an error.
        return

    try:
        payload = decode_token(token, expected_type="access")
        g.current_user = {
            "id": payload.get("sub"),
            "roles": payload.get("roles") or [],
            "permissions": payload.get("permissions") or [],
            "user_type": (payload.get("roles") or [None])[0],
        }
    except TokenExpiredError as e:
        g.auth_error = e
    except AuthenticationError as e:
        g.auth_error = e


def register_middleware(app) -> None:
    """Hook load_current_user into every request."""
    @app.before_request
    def _before():
        load_current_user()










# """
# Request middleware:
# - Extracts & verifies JWT from Authorization header.
# - Populates g.current_user = {"id", "roles", "permissions", "user_type"}.
# - Does NOT reject anonymous requests — that's the decorator's job.
# """

# from __future__ import annotations

# from functools import wraps

# from flask import g, request

# from core.exceptions import AuthenticationError, TokenExpiredError
# from core.logger import get_logger
# from core.security import decode_token

# log = get_logger(__name__)


# def _extract_bearer_token() -> str | None:
#     header = request.headers.get("Authorization", "")
#     if not header:
#         return None
#     parts = header.split()
#     if len(parts) != 2 or parts[0].lower() != "bearer":
#         return None
#     return parts[1]


# def load_current_user() -> None:
#     """
#     Attach g.current_user if a valid access token is present.
#     Called from app.before_request.
#     """
#     token = _extract_bearer_token()
#     if not token:
#         g.current_user = None
#         return

#     try:
#         payload = decode_token(token, expected_type="access")
#         g.current_user = {
#             "id": payload.get("sub"),
#             "roles": payload.get("roles") or [],
#             "permissions": payload.get("permissions") or [],
#             "user_type": (payload.get("roles") or [None])[0],
#         }
#     except TokenExpiredError:
#         # Don't raise here — let the @require_* decorators handle it
#         g.current_user = None
#         g.token_error = "expired"
#     except AuthenticationError:
#         g.current_user = None
#         g.token_error = "invalid"


# def register_middleware(app) -> None:
#     """Hook load_current_user into every request."""
#     @app.before_request
#     def _before():
#         load_current_user()