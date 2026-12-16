"""Guards for the non-removable primary system administrator."""

from core.exceptions import PermissionDeniedError


def is_system_admin(user: dict | None) -> bool:
    return bool(user and (user.get("is_system_admin") or user.get("system_admin_key") == "primary"))


def protect_system_admin(user: dict) -> None:
    """Reject operations that would remove or disable the seeded primary admin."""
    if is_system_admin(user):
        raise PermissionDeniedError("The primary system administrator cannot be removed or disabled.")


def protect_system_admin_status(user: dict, new_status: str) -> None:
    if is_system_admin(user) and new_status != "active":
        raise PermissionDeniedError("The primary system administrator must remain active.")


def protect_system_admin_role(user: dict, role_slug: str) -> None:
    if is_system_admin(user) and role_slug == "admin":
        raise PermissionDeniedError("The primary system administrator must retain the admin role.")
