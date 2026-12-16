"""Gate any AI route: role check + config resolution + rate limit + audit hooks."""

from __future__ import annotations

import functools
import time

from flask import g

from core.exceptions import PermissionDeniedError, ValidationError
from services.ai.config_resolver import resolve_config
from services.ai.module_registry import get_module
from services.ai.rate_limiter import check_and_increment


def ai_module(module_key: str):
    spec = get_module(module_key)
    if not spec:
        raise RuntimeError(f"Unknown AI module '{module_key}' in @ai_module")

    def deco(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            user = getattr(g, "current_user", None)
            if not user:
                raise PermissionDeniedError("Authentication required.")

            # 1. role gate
            role = (user.get("primary_role")
                    or (user.get("roles") or ["customer"])[0])
            if role not in spec["allowed_roles"]:
                raise PermissionDeniedError(
                    f"Module '{module_key}' is not available to your role."
                )

            # 2. config resolution (global → role → org → user)
            cfg = resolve_config(module_key, user)
            if not cfg.get("enabled"):
                raise PermissionDeniedError(f"Module '{module_key}' is disabled.")

            # 3. rate limit
            allowed, remaining = check_and_increment(
                str(user["id"]),
                module_key,
                cfg.get("rate_limit_per_hour", 60),
            )
            if not allowed:
                raise ValidationError(
                    f"Rate limit reached for '{module_key}' "
                    f"({cfg.get('rate_limit_per_hour')}/hour). Try again later."
                )

            # 4. expose to handler
            g.ai_config = cfg
            g.ai_module_key = module_key
            g.ai_started_at = time.time()
            g.ai_rate_remaining = remaining

            return fn(*args, **kwargs)
        return wrapper
    return deco