"""
Catchy Finote-hig — Flask application factory.
"""
from __future__ import annotations

from dotenv import load_dotenv
load_dotenv()

import warnings
warnings.filterwarnings("ignore", category=DeprecationWarning, module=r"^eventlet(\.|$)")

# ==================================================================
# 1. Eventlet Patch
# ==================================================================
import eventlet
# eventlet.monkey_patch()
eventlet.monkey_patch() 

import ssl
import _ssl

# Bypass Eventlet's recursive SSLContext.options patch for PyMongo
# This allows PyMongo to use green sockets safely and non-blockingly.
try:
    ssl.SSLContext.options = _ssl._SSLContext.options
except Exception:
    pass

import threading
import hmac
from flask import Flask, Response, abort, g, request
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix
from bson import ObjectId
from datetime import datetime, date
from flask.json.provider import DefaultJSONProvider
from realtime_ws.socket_manager import socketio
from flask_talisman import Talisman
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from core.cache import init_redis

from config import get_config
from core.database import MongoDB
from core.error_handlers import register_error_handlers
from core.feature_flags import init_feature_flags, listen_for_toggle_changes
from core.logger import configure_logging, get_logger
from core.response import success
from core.middleware import register_middleware

log = get_logger(__name__)


# ---------- JSON provider (Mongo ObjectId + datetime safe) ----------
class MongoJSONProvider(DefaultJSONProvider):
    def default(self, obj):
        if isinstance(obj, ObjectId):
            return str(obj)
        if isinstance(obj, (datetime, date)):
            return obj.isoformat()
        return super().default(obj)


def create_app(env: str | None = None) -> Flask:
    cfg = get_config(env)
    if cfg.__name__ == "ProductionConfig":
        cfg.validate()

    # ---------- Logging ----------
    configure_logging(cfg.LOG_LEVEL, cfg.LOG_FORMAT)

    # ---------- Flask app ----------
    app = Flask(__name__)
    app.json = MongoJSONProvider(app)
    app.config.from_object(cfg)

    # ---------- Redis ----------
    init_redis(cfg.REDIS_URL)

    if cfg.__name__ == "ProductionConfig":
        from core.cache import get_redis
        redis_client = get_redis()
        try:
            if redis_client is None:
                raise RuntimeError("Redis client was not initialized.")
            redis_client.ping()
        except Exception as exc:
            raise RuntimeError(
                "Production requires a reachable Redis service. Set REDIS_URL "
                "to your provider's Redis URL."
            ) from exc

    # ---------- Rate limiting ----------
    try:
        limiter = Limiter(
            app=app,
            key_func=get_remote_address,
            default_limits=["200 per minute"],
            storage_uri=cfg.REDIS_URL,
            strategy="fixed-window",
        )
        app.extensions["limiter"] = limiter
    except ImportError:
        log.warning("flask-limiter not installed — rate limiting skipped.")
        limiter = None

    app.limiter = locals().get("limiter")
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    # ---------- CORS ----------
    CORS(app, origins=cfg.CORS_ORIGINS, supports_credentials=True)

    # ---------- Security headers ----------
    try:
        csp = {
            "default-src": "'self'",
            "img-src": ["'self'", "data:", "https:"],
            "script-src": ["'self'"],
            "style-src": ["'self'", "'unsafe-inline'"],
            "connect-src": ["'self'", "wss:", "https:"],
        }
        force_https = cfg.__class__.__name__ == "ProductionConfig"
        Talisman(
            app,
            force_https=force_https,
            strict_transport_security=force_https,
            content_security_policy=csp if force_https else None,
        )
    except ImportError:
        log.warning("flask-talisman not installed — security headers skipped.")

    # ---------- MongoDB (ONLY CONNECT) ----------
    log.info("⏳ [1/4] Initializing MongoDB Client...")
    MongoDB.init(
        uri=cfg.MONGO_URI,
        db_name=cfg.MONGO_DB_NAME,
        max_pool_size=cfg.MONGO_MAX_POOL_SIZE,
    )
    log.info("✅ [1/4] MongoDB Client Initialized.")

    # ✅ WARMUP: Ping the DB in a background greenlet so the first login is instant
    def _warmup_db():
        try:
            if MongoDB.get().ping():
                log.info("✅ MongoDB connection warmed up.")
            else:
                log.warning("MongoDB is unavailable during startup warmup; the app will retry later.")
        except Exception as e:
            log.error("❌ MongoDB warmup failed: %s", e)
    eventlet.spawn_n(_warmup_db)

    # ---------- Feature flags ----------
    log.info("⏳ [2/4] Initializing Feature Flags...")
    init_feature_flags(
        redis_url=cfg.REDIS_URL,
        default_value=cfg.PAYMENT_TOGGLE_DEFAULT,
    )
    eventlet.spawn_n(listen_for_toggle_changes)
    log.info("✅ [2/4] Feature Flags Initialized.")

    # ---------- Error handlers & Middleware ----------
    log.info("⏳ [3/4] Registering Middleware...")
    register_error_handlers(app)

    from core.audit import install_audit_hook
    install_audit_hook(app)

    register_middleware(app)
    log.info("✅ [3/4] Middleware Registered.")

    @app.before_request
    def _attach_request_context():
        if not getattr(g, "request_id", None):
            g.request_id = request.headers.get("X-Request-ID", "-")
        # Set user_id for log context - updated from load_current_user()
        g.user_id = getattr(g, "current_user", None) and g.current_user.get("id", "") or ""

    @app.get("/health")
    def health():
        db_ok = MongoDB.get().ping()
        return success({"status": "ok" if db_ok else "degraded", "database": "up" if db_ok else "down"})

    @app.get("/ready")
    def ready():
        return success({"ready": MongoDB.get().ping()})

    @app.get("/live")
    def live():
        return success({"alive": True})

    @app.get("/metrics")
    def prometheus_metrics():
        # Keep infrastructure and traffic telemetry behind an explicit secret.
        token = cfg.METRICS_TOKEN
        supplied = request.headers.get("Authorization", "")
        if not token or not hmac.compare_digest(supplied, f"Bearer {token}"):
            abort(404)
        from core.observability import scrape_metrics
        body, content_type = scrape_metrics()
        return Response(body, content_type=content_type)

     

    from api.v1.user_routes import bp as user_bp
    from api.v1.role_routes import bp as role_bp
    from api.v1.settings_routes import bp as settings_bp
    from api.v1.admin_routes import bp as admin_bp
    from api.v1.kyc_routes import bp as kyc_bp
    from api.v1.case_routes import bp as case_bp
    from api.v1.appointment_routes import bp as appt_bp
    from api.v1.document_routes import bp as doc_bp
    from api.v1.consultation_routes import bp as consult_bp
    from api.v1.lawyer_routes import bp as lawyer_bp
    from api.v1.search_routes import bp as search_bp
    from api.v1.notification_routes import bp as notif_bp
    from api.v1.permission_routes import bp as perm_bp
    from api.v1.invoice_routes import bp as invoice_bp
    from api.v1.payment_routes import bp as payment_bp
    from api.v1.wallet_routes import bp as wallet_bp
    from api.v1.withdrawal_routes import bp as withdrawal_bp
    from api.v1.loyalty_routes import bp as loyalty_bp
    from api.v1.rating_routes import bp as rating_bp
    from api.v1.event_routes import bp as event_bp
    from api.v1.media_routes import bp as media_bp
    from api.v1.course_routes import bp as course_bp
    from api.v1.credential_routes import bp as cred_bp
    from api.v1.service_offering_routes import bp as so_bp
    from api.v1.ai_routes import bp as ai_bp
    from api.v1.notification_template_routes import bp as notification_temp_bp
    from api.v1.lawyer_dashboard_routes import bp as lawyer_dashboard_bp
    from api.v1.customer_profile_routes import bp as customer_profile_bp
    from api.v1.ai_modules_public import bp as ai_modules_public_bp
    from api.v1.ai_modules_admin import bp as ai_modules_admin_bp
    from api.v1.ai_research import bp as ai_research_bp
    from api.v1.ai_consultation import bp as ai_consultation_bp
    from api.v1.ai_translation import bp as ai_translation_bp
    from api.v1.ai_lawyer_tools import bp as ai_lawyer_tools_bp
    from api.v1.ai_predictive import bp as ai_predictive_bp
    from api.v1.auth_routes import bp as auth_bp

    from api.v1.public import ALL_PUBLIC_BLUEPRINTS
    for bp in ALL_PUBLIC_BLUEPRINTS:
        app.register_blueprint(bp)

    app.register_blueprint(auth_bp, url_prefix="/api/v1/auth")
    app.register_blueprint(user_bp, url_prefix="/api/v1/users")
    app.register_blueprint(role_bp, url_prefix="/api/v1/roles")
    app.register_blueprint(settings_bp, url_prefix="/api/v1/settings")
    app.register_blueprint(admin_bp, url_prefix="/api/v1/admin")
    app.register_blueprint(kyc_bp, url_prefix="/api/v1/kyc")
    app.register_blueprint(case_bp, url_prefix="/api/v1/cases")
    app.register_blueprint(appt_bp, url_prefix="/api/v1/appointments")
    app.register_blueprint(doc_bp, url_prefix="/api/v1/documents")
    app.register_blueprint(consult_bp, url_prefix="/api/v1/consultations")
    app.register_blueprint(lawyer_bp, url_prefix="/api/v1/lawyers")
    app.register_blueprint(search_bp, url_prefix="/api/v1/search")
    app.register_blueprint(notif_bp, url_prefix="/api/v1/notifications")
    app.register_blueprint(perm_bp, url_prefix="/api/v1/permissions")
    app.register_blueprint(invoice_bp, url_prefix="/api/v1/invoices")
    app.register_blueprint(payment_bp, url_prefix="/api/v1/payments")
    app.register_blueprint(wallet_bp, url_prefix="/api/v1/wallets")
    app.register_blueprint(withdrawal_bp, url_prefix="/api/v1/withdrawals")
    app.register_blueprint(loyalty_bp, url_prefix="/api/v1/loyalty")
    app.register_blueprint(rating_bp, url_prefix="/api/v1/ratings")
    app.register_blueprint(event_bp, url_prefix="/api/v1/events")
    app.register_blueprint(media_bp, url_prefix="/api/v1/media")
    app.register_blueprint(course_bp, url_prefix="/api/v1/courses")
    app.register_blueprint(cred_bp, url_prefix="/api/v1/credentials")
    app.register_blueprint(so_bp, url_prefix="/api/v1/service-offerings")
    app.register_blueprint(ai_bp, url_prefix="/api/v1/ai")
    app.register_blueprint(lawyer_dashboard_bp, url_prefix="/api/v1/lawyer/dashboard")
    app.register_blueprint(customer_profile_bp, url_prefix="/api/v1/customer/profile")
    app.register_blueprint(notification_temp_bp, url_prefix="/api/v1/notifications_temp")

    from api.v1.telegram_routes import bp as telegram_bp
    app.register_blueprint(telegram_bp, url_prefix="/api/v1/telegram")
    from api.v1.legal_document_routes import bp as legal_doc_bp
    app.register_blueprint(legal_doc_bp, url_prefix="/api/v1/legal-documents")

    app.register_blueprint(ai_modules_public_bp,   url_prefix="/api/v1")
    app.register_blueprint(ai_modules_admin_bp,    url_prefix="/api/v1")
    app.register_blueprint(ai_research_bp,         url_prefix="/api/v1")
    app.register_blueprint(ai_consultation_bp,     url_prefix="/api/v1")
    app.register_blueprint(ai_translation_bp,      url_prefix="/api/v1")
    app.register_blueprint(ai_lawyer_tools_bp,     url_prefix="/api/v1")
    app.register_blueprint(ai_predictive_bp,       url_prefix="/api/v1")
    #app.register_blueprint(payment_bp, url_prefix="/api/v1/payments")



    from core.debug_trace import install_debug_trace
    install_debug_trace(app)

    log.info("App '%s' v%s ready (env=%s)", cfg.APP_NAME, cfg.APP_VERSION, env or "default")

    from realtime_ws.socket_manager import init_socketio
    import realtime_ws 
    init_socketio(app)

    def _warmup_ai():
        try:
            from services.rag.gemini_client import warmup as gem_warmup
            result = gem_warmup()
            log.info("✅ Gemini warmup complete: %s", result)
        except Exception as e:
            log.warning("⚠️ Gemini warmup skipped: %s", e)

    eventlet.spawn_n(_warmup_ai)
     
    return app


if __name__ == "__main__":
    app = create_app()
    from realtime_ws.socket_manager import socketio
    
    #Reloader is disabled so the app doesn't hang
    socketio.run(
        app,
        host="0.0.0.0",
        port=5000,
        debug=True,
        use_reloader=True, 
        allow_unsafe_werkzeug=True,   
    )
