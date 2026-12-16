"""
Base configuration shared across all environments.
All values are loaded from environment variables (.env supported).
"""

import os
from datetime import timedelta
from dotenv import load_dotenv
from pathlib import Path

# Path to backend directory and root directory
BASE_DIR = Path(__file__).resolve().parent.parent

# Load .env reliably whether run from root or backend directory
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")
load_dotenv()


def _bool(key: str, default: bool = False) -> bool:
    val = os.getenv(key)
    if val is None:
        return default
    return val.strip().lower() in ("1", "true", "yes", "on")


def _int(key: str, default: int) -> int:
    try:
        return int(os.getenv(key, str(default)))
    except (TypeError, ValueError):
        return default


def _csv(key: str, default: str) -> list[str]:
    return [item.strip() for item in os.getenv(key, default).split(",") if item.strip()]


class BaseConfig:
    """Base configuration — safe defaults shared by all environments."""

    # ---------- App ----------
    APP_NAME = "Catchy Finote-hig"
    APP_VERSION = "3.0.0.3"
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-CHANGE-ME")
    DEBUG = False
    TESTING = False
    PROPAGATE_EXCEPTIONS = True

    # ---------- MongoDB ----------
    MONGO_URI = os.getenv("MONGO_URI")
    MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "catchy_finote_hig")
    MONGO_MAX_POOL_SIZE = _int("MONGO_MAX_POOL_SIZE", 20)
    MONGO_MIN_POOL_SIZE = _int("MONGO_MIN_POOL_SIZE", 0)
    MONGO_SERVER_SELECTION_TIMEOUT_MS = _int("MONGO_SERVER_SELECTION_TIMEOUT_MS", 5000)

    # ---------- Redis ----------
    REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    CACHE_REDIS_URL = os.getenv("CACHE_REDIS_URL", "redis://localhost:6379/1")
    CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/2")
    CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/3")

    # ---------- JWT ----------
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-jwt-CHANGE-ME")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        seconds=_int("JWT_ACCESS_TOKEN_EXPIRES", 3600)
    )
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(
        seconds=_int("JWT_REFRESH_TOKEN_EXPIRES", 2_592_000)  # 30 days
    )
    JWT_TOKEN_LOCATION = ["headers"]
    JWT_HEADER_NAME = "Authorization"
    JWT_HEADER_TYPE = "Bearer"

    # ---------- Password Hashing ----------
    BCRYPT_ROUNDS = _int("BCRYPT_ROUNDS", 12)

    # ---------- Payment Toggle (SRS FR-83) ----------
    PAYMENT_TOGGLE_DEFAULT = _bool("PAYMENT_TOGGLE_DEFAULT", False)  # OFF by default (pilot)
    PAYMENT_TOGGLE_CACHE_KEY = "flag:payment_toggle:global"
    PAYMENT_TOGGLE_PROPAGATION_SECONDS = 5  # NFR-19

    # ---------- Wallet Settings ----------
    WALLET_TRANSFER_LIMIT_MINOR = _int("WALLET_TRANSFER_LIMIT_MINOR", 1000000)  # 100 ETB default

    # ---------- Audit ----------
    AUDIT_ENABLED = _bool("AUDIT_ENABLED", True)

    # ---------- i18n (SRS §2.4 — Amharic + English) ----------
    DEFAULT_LANGUAGE = os.getenv("DEFAULT_LANGUAGE", "en")
    SUPPORTED_LANGUAGES = os.getenv("SUPPORTED_LANGUAGES", "en,am").split(",")

    # ---------- Rate Limiting ----------
    RATELIMIT_DEFAULT = os.getenv("RATELIMIT_DEFAULT", "200 per minute")
    RATELIMIT_STORAGE_URI = REDIS_URL

    # ---------- CORS ----------
    CORS_ORIGINS = _csv("CORS_ORIGINS", "*")

    # ---------- Logging ----------
    LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")
    LOG_FORMAT = os.getenv("LOG_FORMAT", "json")  # json | console
    METRICS_TOKEN = os.getenv("METRICS_TOKEN", "")

    # ---------- Storage ----------
    STORAGE_BACKEND = os.getenv("STORAGE_BACKEND", "local")
    STORAGE_LOCAL_PATH = os.getenv("STORAGE_LOCAL_PATH", "/var/catchy/storage")

    # ---------- Pagination ----------
    DEFAULT_PAGE_SIZE = _int("DEFAULT_PAGE_SIZE", 20)
    MAX_PAGE_SIZE = _int("MAX_PAGE_SIZE", 100)
    MAX_CONTENT_LENGTH = _int("MAX_CONTENT_LENGTH", 30 * 1024 * 1024)

    # ---------- Security Headers ----------
    SECURE_HEADERS = {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "X-XSS-Protection": "1; mode=block",
        "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
        "Referrer-Policy": "strict-origin-when-cross-origin",
    }

        # Storage
    STORAGE_BACKEND: str = os.getenv("STORAGE_BACKEND", "local")   # "local" | "s3" | "minio"
    STORAGE_ROOT: str = os.getenv(
        "STORAGE_ROOT",
        str(BASE_DIR / "storage"),      
    )


    # ---------- Webhooks & AddisPay Configuration ----------
    WEBHOOK_VERIFY_SIGNATURE = _bool("WEBHOOK_VERIFY_SIGNATURE", False)

    ADDISPAY_BASE_URL = (os.getenv("ADDISPAY_BASE_URL") or "https://uat.api.addispay.et").strip().rstrip("/")
    ADDISPAY_API_KEY = (os.getenv("ADDISPAY_API_KEY") or "").strip()
    ADDISPAY_WEBHOOK_SECRET = (os.getenv("ADDISPAY_WEBHOOK_SECRET") or "").strip().strip('"').strip("'")
    ADDISPAY_SIGNATURE_HEADER = (os.getenv("ADDISPAY_SIGNATURE_HEADER") or "X-Webhook-Signature").strip()
    ADDISPAY_BYPASS_SIGNATURE = _bool("ADDISPAY_BYPASS_SIGNATURE", False)

    # Centrally managed public URL (ngrok tunnel or production domain)
    # When ngrok restarts, change ONLY BACKEND_PUBLIC_BASE_URL in .env
    BACKEND_PUBLIC_BASE_URL = (
        os.getenv("BACKEND_PUBLIC_BASE_URL")
        or os.getenv("NGROK_BASE_URL")
        or ""
    ).strip().strip('"').strip("'").rstrip(",").rstrip("/")

    # Guaranteed valid callback URLs without spaces or trailing characters
    ADDISPAY_SUCCESS_CALLBACK_URL = (
        os.getenv("ADDISPAY_SUCCESS_CALLBACK_URL")
        or os.getenv("success_callback_url")
        or (f"{BACKEND_PUBLIC_BASE_URL}/api/v1/payments/webhook" if BACKEND_PUBLIC_BASE_URL else "")
    ).strip().strip('"').strip("'").rstrip(",").rstrip("/")

    ADDISPAY_ERROR_CALLBACK_URL = (
        os.getenv("ADDISPAY_ERROR_CALLBACK_URL")
        or os.getenv("error_callback_url")
        or (f"{BACKEND_PUBLIC_BASE_URL}/api/v1/payments/webhook" if BACKEND_PUBLIC_BASE_URL else "")
    ).strip().strip('"').strip("'").rstrip(",").rstrip("/")

    FRONTEND_PAYMENT_REDIRECT_URL = (
        os.getenv("FRONTEND_PAYMENT_REDIRECT_URL")
        or "http://localhost:5173/app/service-offerings/requests/me"
    ).strip().strip('"').strip("'").rstrip(",").rstrip("/")

    
