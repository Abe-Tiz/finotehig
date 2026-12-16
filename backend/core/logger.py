"""
Structured logging setup for Catchy Finote-hig.

- Console: colored, single-line, human-readable (dev)
- File:    JSON, rotated daily + by size (prod-grade)
- Investigation log: logs/investigation.log (trace, errors, audit, warnings+)
- Path:    backend/logs/
- Also silences noisy third-party libraries.
"""

import logging
import sys
import json
import os
from logging.handlers import RotatingFileHandler, TimedRotatingFileHandler
from datetime import datetime, timezone
from pathlib import Path


# -----------------------------------------------------------------------------
# Paths
# -----------------------------------------------------------------------------
BACKEND_DIR = Path(__file__).resolve().parent.parent
LOGS_DIR = BACKEND_DIR / "logs"
LOGS_DIR.mkdir(parents=True, exist_ok=True, mode=0o700)
try:
    LOGS_DIR.chmod(0o700)
    for _log_path in LOGS_DIR.glob("*.log*"):
        if _log_path.is_file():
            _log_path.chmod(0o600)
except OSError:
    pass


# -----------------------------------------------------------------------------
# Formatters & Filters
# -----------------------------------------------------------------------------
_CONTEXT_FIELDS = (
    "request_id",
    "user_id",
    "user_roles",
    "method",
    "path",
    "remote_addr",
    "module",
    "action",
    "status_code",
    "duration_ms",
    "error_code",
)


class JSONFormatter(logging.Formatter):
    """Single-line JSON — one log record per line (great for log aggregation & investigation)."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "source": f"{record.module}.{record.funcName}:{record.lineno}",
            "message": record.getMessage(),
        }
        for key in _CONTEXT_FIELDS:
            val = getattr(record, key, None)
            if val not in (None, "", []):
                payload[key] = val

        extra_data = getattr(record, "investigation_data", None)
        if isinstance(extra_data, dict) and extra_data:
            payload["details"] = extra_data

        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)

        return json.dumps(payload, ensure_ascii=False, default=str)


class RequestContextFilter(logging.Filter):
    """Inject Flask request context (request_id, user_id, route, IP) into every log record."""

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            from flask import g, has_request_context, request

            if has_request_context():
                if not getattr(record, "request_id", None):
                    record.request_id = (
                        getattr(g, "_trace_id", None)
                        or getattr(g, "request_id", None)
                        or request.headers.get("X-Request-ID")
                        or ""
                    )

                actor = getattr(g, "current_user", None)
                if not getattr(record, "user_id", None):
                    uid = getattr(g, "user_id", None) or (
                        actor.get("id") if isinstance(actor, dict) else ""
                    )
                    if uid:
                        record.user_id = str(uid)

                if not getattr(record, "user_roles", None) and isinstance(actor, dict):
                    roles = actor.get("roles")
                    if roles:
                        record.user_roles = roles

                if not getattr(record, "method", None):
                    record.method = request.method
                if not getattr(record, "path", None):
                    record.path = request.path
                if not getattr(record, "remote_addr", None):
                    # ProxyFix applies the trusted proxy configuration; do not
                    # read an arbitrary client supplied forwarding header.
                    record.remote_addr = request.remote_addr or ""
        except Exception:
            pass
        return True


class InvestigationFilter(logging.Filter):
    """Route trace logs, errors, warnings, and security/audit events to investigation.log."""

    INCLUDED_LOGGERS = (
        "debug.trace",
        "core.error_handlers",
        "core.audit",
        "core.permissions",
        "services.auth_service",
        "services.payment",
        "services.wallet_service",
        "services.withdrawal_service",
        "services.invoice_service",
    )

    def filter(self, record: logging.LogRecord) -> bool:
        if record.levelno >= logging.WARNING:
            return True
        return any(record.name.startswith(prefix) for prefix in self.INCLUDED_LOGGERS)


class ColorFormatter(logging.Formatter):
    """Colored, readable output for the terminal."""

    COLORS = {
        "DEBUG":    "\033[36m",       # cyan
        "INFO":     "\033[32m",       # green
        "WARNING":  "\033[33m",       # yellow
        "ERROR":    "\033[31m",       # red
        "CRITICAL": "\033[41m\033[97m",  # white on red
    }
    RESET = "\033[0m"
    DIM = "\033[2m"

    def format(self, record: logging.LogRecord) -> str:
        color = self.COLORS.get(record.levelname, "")
        ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
        level = f"{color}{record.levelname:^8}{self.RESET}"
        name = f"{self.DIM}{record.name}{self.RESET}"
        req_id = getattr(record, "request_id", "")
        cid = f" {self.DIM}[{req_id}]{self.RESET}" if req_id and req_id != "-" else ""
        msg = record.getMessage()

        base = f"{level} {self.DIM}{ts}{self.RESET}{cid} {name}: {msg}"

        if record.exc_info:
            base += "\n" + self.formatException(record.exc_info)

        return base


class SecureRotatingFileHandler(RotatingFileHandler):
    """Keep active log files private across initial creation and rollover."""

    def _open(self):
        stream = super()._open()
        try:
            os.chmod(self.baseFilename, 0o600)
        except OSError:
            pass
        return stream


class SecureTimedRotatingFileHandler(TimedRotatingFileHandler):
    def _open(self):
        stream = super()._open()
        try:
            os.chmod(self.baseFilename, 0o600)
        except OSError:
            pass
        return stream


# -----------------------------------------------------------------------------
# Logger config
# -----------------------------------------------------------------------------
_configured = False


def configure_logging(level: str = "INFO", fmt: str = "json") -> None:
    """
    Configure root logger once at app startup.

    Always writes:
      - Colored stream to stdout
      - JSON to logs/app.log            (rotated by size, 10 MB × 5 backups)
      - JSON to logs/app-daily.log      (rotated daily, kept 30 days)
      - JSON to logs/errors.log         (WARNING+, rotated by size)
      - JSON to logs/investigation.log  (Trace + Audit + Auth/Finance + WARNING+, rotated by size)
    """
    global _configured
    if _configured:
        return

    root = logging.getLogger()
    ctx_filter = RequestContextFilter()
    root.addFilter(ctx_filter)
    root.handlers.clear()
    root.setLevel(level.upper())
    file_fmt = JSONFormatter()

    # ---------- 1. Colored console ----------
    console = logging.StreamHandler(sys.stdout)
    console.setFormatter(file_fmt if fmt.lower() == "json" else ColorFormatter())
    console.setLevel(level.upper())
    console.addFilter(ctx_filter)
    root.addHandler(console)

    # ---------- 2. Rotating JSON (all levels) ----------
    size_handler = SecureRotatingFileHandler(
        LOGS_DIR / "app.log",
        maxBytes=10 * 1024 * 1024,   # 10 MB
        backupCount=5,
        encoding="utf-8",
    )
    size_handler.setFormatter(file_fmt)
    size_handler.setLevel(level.upper())
    size_handler.addFilter(ctx_filter)
    root.addHandler(size_handler)

    # ---------- 3. Daily rotating JSON ----------
    daily_handler = SecureTimedRotatingFileHandler(
        LOGS_DIR / "app-daily.log",
        when="midnight",
        interval=1,
        backupCount=30,              # keep 30 days
        encoding="utf-8",
        utc=True,
    )
    daily_handler.suffix = "%Y-%m-%d"
    daily_handler.setFormatter(file_fmt)
    daily_handler.setLevel(level.upper())
    daily_handler.addFilter(ctx_filter)
    root.addHandler(daily_handler)

    # ---------- 4. Errors-only file ----------
    error_handler = SecureRotatingFileHandler(
        LOGS_DIR / "errors.log",
        maxBytes=5 * 1024 * 1024,
        backupCount=5,
        encoding="utf-8",
    )
    error_handler.setFormatter(file_fmt)
    error_handler.setLevel(logging.WARNING)
    error_handler.addFilter(ctx_filter)
    root.addHandler(error_handler)

    # ---------- 5. Dedicated Investigation Log ----------
    investigation_handler = SecureRotatingFileHandler(
        LOGS_DIR / "investigation.log",
        maxBytes=10 * 1024 * 1024,
        backupCount=5,
        encoding="utf-8",
    )
    investigation_handler.setFormatter(file_fmt)
    investigation_handler.setLevel(logging.INFO)
    investigation_handler.addFilter(ctx_filter)
    investigation_handler.addFilter(InvestigationFilter())
    root.addHandler(investigation_handler)

    # ---------- 6. Silence noisy third-party libraries ----------
    noisy_libs = (
        # HTTP / network
        "httpcore",
        "httpx",
        "urllib3",
        "urllib3.connectionpool",
        "requests",
        # Google / Gemini
        "google_genai",
        "google.generativeai",
        "google.auth",
        "google.api_core",
        # DB / cache
        "pymongo",
        "pymongo.command",
        "pymongo.connection",
        "pymongo.serverSelection",
        "pymongo.topology",
        "motor",
        "redis",
        "redis.connection",
        # WSGI / dev server
        "werkzeug",
        "werkzeug._internal",
        # Concurrency / async
        "asyncio",
        "concurrent",
        # Eventlet
        "eventlet",
        "eventlet.wsgi",
        "eventlet.hubs",
        # Socket.IO internals
        "engineio",
        "engineio.server",
        "socketio",
        "socketio.server",
        # Google SDK extra verbosity
        "absl",
        "grpc",
    )
    for name in noisy_libs:
        logging.getLogger(name).setLevel(logging.WARNING)

    # The Gemini AFC notice is informational, not a problem
    logging.getLogger("google_genai.models").setLevel(logging.ERROR)

    _configured = True


def get_logger(name: str) -> logging.Logger:
    """Return a namespaced logger."""
    return logging.getLogger(name)
