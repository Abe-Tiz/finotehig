"""Dispatch Celery tasks, with an optional synchronous cPanel fallback."""

from __future__ import annotations

import os
from typing import Any


def dispatch(task: Any, *args: Any, **kwargs: Any) -> Any:
    """Run locally in cPanel cron mode; otherwise enqueue with Celery."""
    eager = os.getenv("CPANEL_CRON_MODE", "").strip().lower() in {
        "1", "true", "yes", "on"
    }
    if eager:
        return task.apply(args=args, kwargs=kwargs, throw=True).get()
    return task.delay(*args, **kwargs)
