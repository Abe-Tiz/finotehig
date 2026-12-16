"""Production environment configuration."""

import os

from .base import BaseConfig


class ProductionConfig(BaseConfig):
    DEBUG = False
    TESTING = False
    LOG_LEVEL = "INFO"
    LOG_FORMAT = "json"

    # Enforce stronger security in prod
    SESSION_COOKIE_SECURE = True
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"

    @classmethod
    def validate(cls) -> None:
        """Fail startup when required production secrets/services are missing."""
        required = (
            "SECRET_KEY",
            "JWT_SECRET_KEY",
            "MASTER_ENCRYPTION_KEY",
            "MONGO_URI",
            "REDIS_URL",
            "BACKEND_PUBLIC_BASE_URL",
        )
        missing = [name for name in required if not os.getenv(name, "").strip()]
        if missing:
            raise RuntimeError(
                "Missing required production environment variables: "
                + ", ".join(missing)
            )

        for name in ("SECRET_KEY", "JWT_SECRET_KEY", "MASTER_ENCRYPTION_KEY"):
            value = os.environ[name]
            if len(value) < 32 or "change-me" in value.lower() or value.lower().startswith("dev-"):
                raise RuntimeError(f"{name} must be a unique secret of at least 32 characters.")

        if os.environ["SECRET_KEY"] == os.environ["JWT_SECRET_KEY"]:
            raise RuntimeError("SECRET_KEY and JWT_SECRET_KEY must be different values.")

        origins = cls.CORS_ORIGINS
        if not origins or "*" in origins:
            raise RuntimeError("Set CORS_ORIGINS to the production frontend origin(s); wildcard is not allowed.")
        if any(not origin.startswith("https://") for origin in origins):
            raise RuntimeError("Production CORS_ORIGINS must contain HTTPS origins only.")

        if not cls.BACKEND_PUBLIC_BASE_URL.startswith("https://"):
            raise RuntimeError("BACKEND_PUBLIC_BASE_URL must be the public HTTPS API URL.")
