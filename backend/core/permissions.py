"""
RBAC enforcement primitives.
Usage:
    @require_permission("case.create")
    @require_role("lawyer", "admin")
    @require_any_permission(["case.update", "case.approve"])
"""

from __future__ import annotations

from functools import wraps
from typing import Iterable

from flask import g, request

from core.exceptions import AuthenticationError, PermissionDeniedError


def _current_user() -> dict | None:
    return getattr(g, "current_user", None)


def _raise_unauthenticated() -> None:
    """
    Re-raise the ORIGINAL auth failure if the request carried a bad token
    (expired / invalid / wrong type). This preserves the specific `code`
    (e.g. token_expired) so clients can react correctly.

    Falls back to a generic AuthenticationError when no token was present.
    """
    original = getattr(g, "auth_error", None)
    if original is not None:
        raise original
    raise AuthenticationError("Authentication required.")


def _load_permissions_from_jwt() -> set[str]:
    """
    Permissions come from the JWT payload (loaded at login) OR from g.current_user.
    Production may swap this for a DB lookup if dynamic permission updates matter.
    """
    user = _current_user()
    if not user:
        return set()
    return set(user.get("permissions") or [])


def require_authentication(fn):
    """Ensure a valid JWT is present."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not _current_user():
            _raise_unauthenticated()
        return fn(*args, **kwargs)
    return wrapper


def require_permission(permission_code: str):
    """Require exactly one permission."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = _current_user()
            if not user:
                _raise_unauthenticated()
            if permission_code not in _load_permissions_from_jwt():
                raise PermissionDeniedError(
                    f"Missing required permission: {permission_code}"
                )
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def require_any_permission(permission_codes: Iterable[str]):
    """Require at least one of the listed permissions."""
    codes = set(permission_codes)
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = _current_user()
            if not user:
                _raise_unauthenticated()
            user_perms = _load_permissions_from_jwt()
            if not (codes & user_perms):
                raise PermissionDeniedError(
                    f"Requires one of: {', '.join(sorted(codes))}"
                )
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def require_role(*roles: str):
    """Require user to have at least one of the given roles."""
    allowed = set(roles)
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = _current_user()
            if not user:
                _raise_unauthenticated()
            if not allowed.intersection(user.get("roles") or []):
                raise PermissionDeniedError(
                    f"Requires role: {', '.join(sorted(allowed))}"
                )
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def has_permission(permission_code: str) -> bool:
    """Non-decorator check (inside services)."""
    return permission_code in _load_permissions_from_jwt()


def has_role(role: str) -> bool:
    user = _current_user()
    return bool(user) and role in (user.get("roles") or [])











# """
# RBAC enforcement primitives.
# Usage:
#     @require_permission("case.create")
#     @require_role("lawyer", "admin")
#     @require_any_permission(["case.update", "case.approve"])
# """

# from __future__ import annotations

# from functools import wraps
# from typing import Iterable

# from flask import g, request

# from core.exceptions import AuthenticationError, PermissionDeniedError


# def _current_user() -> dict | None:
#     return getattr(g, "current_user", None)


# def _load_permissions_from_jwt() -> set[str]:
#     """
#     Permissions come from the JWT payload (loaded at login) OR from g.current_user.
#     Production may swap this for a DB lookup if dynamic permission updates matter.
#     """
#     user = _current_user()
#     if not user:
#         return set()
#     return set(user.get("permissions") or [])


# def require_authentication(fn):
#     """Ensure a valid JWT is present."""
#     @wraps(fn)
#     def wrapper(*args, **kwargs):
#         if not _current_user():
#             raise AuthenticationError()
#         return fn(*args, **kwargs)
#     return wrapper


# def require_permission(permission_code: str):
#     """Require exactly one permission."""
#     def decorator(fn):
#         @wraps(fn)
#         def wrapper(*args, **kwargs):
#             user = _current_user()
#             if not user:
#                 raise AuthenticationError()
#             if permission_code not in _load_permissions_from_jwt():
#                 raise PermissionDeniedError(
#                     f"Missing required permission: {permission_code}"
#                 )
#             return fn(*args, **kwargs)
#         return wrapper
#     return decorator


# def require_any_permission(permission_codes: Iterable[str]):
#     """Require at least one of the listed permissions."""
#     codes = set(permission_codes)
#     def decorator(fn):
#         @wraps(fn)
#         def wrapper(*args, **kwargs):
#             user = _current_user()
#             if not user:
#                 raise AuthenticationError()
#             user_perms = _load_permissions_from_jwt()
#             if not (codes & user_perms):
#                 raise PermissionDeniedError(
#                     f"Requires one of: {', '.join(sorted(codes))}"
#                 )
#             return fn(*args, **kwargs)
#         return wrapper
#     return decorator


# def require_role(*roles: str):
#     """Require user to have at least one of the given roles."""
#     allowed = set(roles)
#     def decorator(fn):
#         @wraps(fn)
#         def wrapper(*args, **kwargs):
#             user = _current_user()
#             if not user:
#                 raise AuthenticationError()
#             if not allowed.intersection(user.get("roles") or []):
#                 raise PermissionDeniedError(
#                     f"Requires role: {', '.join(sorted(allowed))}"
#                 )
#             return fn(*args, **kwargs)
#         return wrapper
#     return decorator


# def has_permission(permission_code: str) -> bool:
#     """Non-decorator check (inside services)."""
#     return permission_code in _load_permissions_from_jwt()


# def has_role(role: str) -> bool:
#     user = _current_user()
#     return bool(user) and role in (user.get("roles") or [])