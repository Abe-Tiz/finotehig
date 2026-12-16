"""Configuration package — environment dispatch."""

import os

from .base import BaseConfig
from .development import DevelopmentConfig
from .production import ProductionConfig
from .testing import TestingConfig

_CONFIG_MAP = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
}


def get_config(env: str | None = None):
    """Return config class based on FLASK_ENV."""
    env = env or os.getenv("FLASK_ENV", "development")
    return _CONFIG_MAP.get(env, DevelopmentConfig)


__all__ = [
    "BaseConfig",
    "DevelopmentConfig",
    "ProductionConfig",
    "TestingConfig",
    "get_config",
]