"""Development environment configuration."""

from .base import BaseConfig


class DevelopmentConfig(BaseConfig):
    DEBUG = True
    TESTING = False
    LOG_LEVEL = "DEBUG"
    LOG_FORMAT = "console"
    PROPAGATE_EXCEPTIONS = True