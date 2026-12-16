"""
MongoDB connection manager using PyMongo (sync) with a Motor-ready design.
Provides a thread-safe singleton client, DB accessor, and index bootstrap.
"""

from __future__ import annotations

import atexit
import time
from threading import Lock
from typing import Optional

from pymongo import MongoClient, ASCENDING, DESCENDING, GEOSPHERE
from pymongo.database import Database
from pymongo.errors import ConfigurationError
from pymongo import monitoring

from core.collections import Collections
from core.logger import get_logger

log = get_logger(__name__)


class SlowCommandMonitor(monitoring.CommandListener):
    """Log slow/failed Mongo commands without recording query contents."""

    def __init__(self, threshold_ms: int = 500):
        self.threshold_ms = threshold_ms

    def started(self, event):
        return

    def succeeded(self, event):
        if event.duration_micros >= self.threshold_ms * 1000:
            log.warning("Slow MongoDB command", extra={
                "action": "slow_query", "duration_ms": round(event.duration_micros / 1000, 1),
                "investigation_data": {"command": event.command_name, "database": event.database_name},
            })

    def failed(self, event):
        log.error("MongoDB command failed", extra={
            "action": "database_command_failed", "duration_ms": round(event.duration_micros / 1000, 1),
            "investigation_data": {"command": event.command_name, "database": event.database_name},
        })


class MongoDB:
    """Singleton MongoDB wrapper."""

    _instance: Optional["MongoDB"] = None
    _lock = Lock()

    def __init__(self, uri: str, db_name: str, max_pool_size: int = 100):
        self._uri = uri
        self._db_name = db_name
        self._max_pool_size = max_pool_size
        self._client: MongoClient | None = None
        self._db: Database | None = None
        self._client_lock = Lock()
        self._client_error: Exception | None = None
        self._retry_after = 0.0
        log.info("MongoDB client configured for db=%s", db_name)

    def _ensure_client(self) -> MongoClient:
        """Create the PyMongo client on demand so transient DNS outages do not block app startup."""
        if self._client is not None:
            return self._client
        with self._client_lock:
            if self._client is None:
                now = time.monotonic()
                if now < self._retry_after:
                    raise ConfigurationError("MongoDB client is temporarily unavailable; retry scheduled.") from self._client_error
                try:
                    client = MongoClient(
                        self._uri,
                        maxPoolSize=self._max_pool_size,
                        serverSelectionTimeoutMS=10000,
                        connectTimeoutMS=10000,
                        socketTimeoutMS=20000,
                        tz_aware=True,
                        connect=False,
                        event_listeners=[SlowCommandMonitor()],
                    )
                    self._client = client
                    self._db = client[self._db_name]
                    self._client_error = None
                except Exception as exc:
                    self._client_error = exc
                    self._retry_after = time.monotonic() + 30
                    raise
        return self._client

    # ---------- Factory ----------
    @classmethod
    def init(cls, uri: str, db_name: str, max_pool_size: int = 100) -> "MongoDB":
        with cls._lock:
            if cls._instance is None:
                cls._instance = cls(uri, db_name, max_pool_size)
            return cls._instance

    @classmethod
    def get(cls) -> "MongoDB":
        if cls._instance is None:
            raise ConfigurationError("MongoDB not initialized. Call MongoDB.init() first.")
        return cls._instance

    # ---------- Accessors ----------
    @property
    def client(self) -> MongoClient:
        return self._ensure_client()

    @property
    def db(self) -> Database:
        return self._ensure_client()[self._db_name]

    @property
    def name(self) -> str:
        return self._db_name

    def collection(self, name: str):
        return self.db[name]

    # ---------- Health ----------
    def ping(self) -> bool:
        try:
            self.client.admin.command("ping")
            return True
        except Exception as e:  # pragma: no cover
            log.error("MongoDB ping failed: %s", e)
            return False

    # ---------- Shutdown ----------
    def close(self) -> None:
        try:
            if self._client is not None:
                self._client.close()
            log.info("MongoDB client closed")
        except Exception as e:  # pragma: no cover
            log.warning("Error closing MongoDB client: %s", e)


def get_db() -> Database:
    """Convenience accessor used across services."""
    return MongoDB.get().db


def get_collection(name: str):
    """Get a collection by name."""
    return MongoDB.get().collection(name)


# ------------------------------------------------------------------
# Index bootstrap — run once at app startup (SRS migration parity)
# ------------------------------------------------------------------
def ensure_indexes() -> None:
    """Create indexes for Phase 1 collections (safe to call repeatedly)."""
    db = get_db()

    # ---------- users ----------
    db[Collections.USERS].create_index([("email", ASCENDING)], unique=True, name="idx_users_email")
    db[Collections.USERS].create_index([("phone", ASCENDING)], unique=True, name="idx_users_phone")
    db[Collections.USERS].create_index(
        [("user_type", ASCENDING), ("status", ASCENDING)], name="idx_users_type_status"
    )
    db[Collections.USERS].create_index([("created_at", DESCENDING)], name="idx_users_created")

    # ---------- roles / permissions ----------
    db[Collections.ROLES].create_index([("name", ASCENDING)], unique=True, name="idx_roles_name")
    db[Collections.ROLES].create_index([("slug", ASCENDING)], unique=True, name="idx_roles_slug")
    db[Collections.ROLES].create_index([("parent_role_id", ASCENDING)], name="idx_roles_parent")

    db[Collections.PERMISSIONS].create_index(
        [("code", ASCENDING)], unique=True, name="idx_perms_code"
    )
    db[Collections.PERMISSIONS].create_index([("module", ASCENDING)], name="idx_perms_module")

    db[Collections.ROLE_PERMISSIONS].create_index(
        [("role_id", ASCENDING), ("permission_id", ASCENDING)],
        unique=True,
        name="idx_role_perm_unique",
    )
    db[Collections.ROLE_PERMISSIONS].create_index(
        [("permission_id", ASCENDING)], name="idx_role_perm_perm"
    )

    db[Collections.USER_ROLES].create_index(
        [("user_id", ASCENDING), ("role_id", ASCENDING)],
        unique=True,
        name="idx_user_role_unique",
    )
    db[Collections.USER_ROLES].create_index([("role_id", ASCENDING)], name="idx_user_role_role")

    # ---------- kyc ----------
    db[Collections.KYC_VERIFICATIONS].create_index(
        [("user_id", ASCENDING), ("status", ASCENDING)], name="idx_kyc_user_status"
    )
    db[Collections.KYC_VERIFICATIONS].create_index(
        [("created_at", DESCENDING)], name="idx_kyc_created"
    )

    # ---------- settings ----------
    db[Collections.SETTINGS].create_index([("key", ASCENDING)], unique=True, name="idx_setting_key")
    db[Collections.SETTINGS].create_index([("category", ASCENDING)], name="idx_setting_category")

    # ---------- payment toggle logs ----------
    db[Collections.PAYMENT_TOGGLE_LOGS].create_index(
        [("created_at", DESCENDING)], name="idx_toggle_created"
    )
    db[Collections.PAYMENT_TOGGLE_LOGS].create_index(
        [("scope", ASCENDING), ("created_at", DESCENDING)], name="idx_toggle_scope"
    )

    # ---------- audit logs ----------
    db[Collections.AUDIT_LOGS].create_index(
        [("created_at", DESCENDING)], name="idx_audit_created"
    )
    db[Collections.AUDIT_LOGS].create_index(
        [("actor_id", ASCENDING), ("created_at", DESCENDING)], name="idx_audit_actor"
    )
    db[Collections.AUDIT_LOGS].create_index(
        [("module", ASCENDING), ("created_at", DESCENDING)], name="idx_audit_module"
    )
    db[Collections.AUDIT_LOGS].create_index(
        [("entity_type", ASCENDING), ("entity_id", ASCENDING)], name="idx_audit_entity"
    )

    # log.info("Phase 1 indexes ensured.")

    # =============================================================
    # Phase 2 — Core Legal
    # =============================================================

    # case_categories
    db[Collections.CASE_CATEGORIES].create_index([("name", ASCENDING)], unique=True, name="idx_case_cat_name")
    db[Collections.CASE_CATEGORIES].create_index([("parent_category_id", ASCENDING)], name="idx_case_cat_parent")

    # cases
    db[Collections.CASES].create_index([("case_number", ASCENDING)], unique=True, name="idx_cases_number")
    db[Collections.CASES].create_index([("lawyer_id", ASCENDING), ("status", ASCENDING)], name="idx_cases_lawyer_status")
    db[Collections.CASES].create_index([("customer_id", ASCENDING), ("status", ASCENDING)], name="idx_cases_customer_status")
    db[Collections.CASES].create_index([("category_id", ASCENDING)], name="idx_cases_category")
    db[Collections.CASES].create_index([("tags", ASCENDING)], name="idx_cases_tags")

    # case_notes
    db[Collections.CASE_NOTES].create_index([("case_id", ASCENDING), ("created_at", DESCENDING)], name="idx_case_notes_case")
    db[Collections.CASE_NOTES].create_index([("author_id", ASCENDING)], name="idx_case_notes_author")

    # case_timeline_events
    db[Collections.CASE_TIMELINE_EVENTS].create_index([("case_id", ASCENDING), ("occurred_at", DESCENDING)], name="idx_timeline_case")

    # availability_slots
    db[Collections.AVAILABILITY_SLOTS].create_index([("lawyer_id", ASCENDING), ("day_of_week", ASCENDING)], name="idx_avail_lawyer_day")

    # appointments
    db[Collections.APPOINTMENTS].create_index([("appointment_number", ASCENDING)], unique=True, name="idx_appt_number")
    db[Collections.APPOINTMENTS].create_index([("lawyer_id", ASCENDING), ("scheduled_start", ASCENDING)], name="idx_appt_lawyer_start")
    db[Collections.APPOINTMENTS].create_index([("customer_id", ASCENDING), ("scheduled_start", ASCENDING)], name="idx_appt_customer_start")
    db[Collections.APPOINTMENTS].create_index([("status", ASCENDING)], name="idx_appt_status")

    # document_folders
    db[Collections.DOCUMENT_FOLDERS].create_index([("owner_id", ASCENDING), ("case_id", ASCENDING)], name="idx_folder_owner_case")

    # documents
    db[Collections.DOCUMENTS].create_index([("owner_id", ASCENDING), ("is_deleted", ASCENDING)], name="idx_doc_owner")
    db[Collections.DOCUMENTS].create_index([("case_id", ASCENDING)], name="idx_doc_case")
    db[Collections.DOCUMENTS].create_index([("metadata_tags", ASCENDING)], name="idx_doc_tags")

    # document_versions
    db[Collections.DOCUMENT_VERSIONS].create_index([("document_id", ASCENDING), ("version_number", ASCENDING)], unique=True, name="idx_docver_unique")

    # document_shares
    db[Collections.DOCUMENT_SHARES].create_index([("document_id", ASCENDING), ("shared_with_user_id", ASCENDING)], unique=True, name="idx_share_unique")

    # document_access_logs
    db[Collections.DOCUMENT_ACCESS_LOGS].create_index([("document_id", ASCENDING), ("created_at", DESCENDING)], name="idx_doclog_doc")
    db[Collections.DOCUMENT_ACCESS_LOGS].create_index([("user_id", ASCENDING)], name="idx_doclog_user")

    # log.info("Phase 2 indexes ensured.")

        # =============================================================
    # Phase 3 — Engagement
    # =============================================================

    # lawyer_profiles
    db[Collections.LAWYER_PROFILES].create_index([("user_id", ASCENDING)], unique=True, name="idx_lawyer_user")
    db[Collections.LAWYER_PROFILES].create_index([("license_number", ASCENDING)], unique=True, name="idx_lawyer_license")
    db[Collections.LAWYER_PROFILES].create_index([("gps_location", "2dsphere")], name="idx_lawyer_geo")
    db[Collections.LAWYER_PROFILES].create_index([("specialties", ASCENDING)], name="idx_lawyer_specialties")
    db[Collections.LAWYER_PROFILES].create_index([("languages", ASCENDING)], name="idx_lawyer_languages")
    db[Collections.LAWYER_PROFILES].create_index([("rating_avg", DESCENDING)], name="idx_lawyer_rating")

    # customer_profiles
    db[Collections.CUSTOMER_PROFILES].create_index([("user_id", ASCENDING)], unique=True, name="idx_customer_user")
    db[Collections.CUSTOMER_PROFILES].create_index([("gps_location", "2dsphere")], name="idx_customer_geo", sparse=True)

    # consultations
    db[Collections.CONSULTATIONS].create_index([("consultation_number", ASCENDING)], unique=True, name="idx_consult_number")
    db[Collections.CONSULTATIONS].create_index([("lawyer_id", ASCENDING), ("status", ASCENDING)], name="idx_consult_lawyer_status")
    db[Collections.CONSULTATIONS].create_index([("customer_id", ASCENDING), ("status", ASCENDING)], name="idx_consult_customer_status")

    # consultation_messages
    db[Collections.CONSULTATION_MESSAGES].create_index([("consultation_id", ASCENDING), ("created_at", ASCENDING)], name="idx_msg_consult_time")

    # consultation_transcripts
    db[Collections.CONSULTATION_TRANSCRIPTS].create_index([("consultation_id", ASCENDING)], unique=True, name="idx_transcript_consult")

    # search_history
    db[Collections.SEARCH_HISTORY].create_index([("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_search_user_time")

    # favorite_lawyers
    db[Collections.FAVORITE_LAWYERS].create_index([("customer_id", ASCENDING), ("lawyer_id", ASCENDING)], unique=True, name="idx_fav_unique")

    #multilingual text search (FR-114)
    db[Collections.LAWYER_PROFILES].create_index([("bio", "text"), ("specialties", "text")],name="idx_lawyer_text",default_language="none",  # language-neutral, works for am + en
    )
    # Permissions (custom management)
    # db[Collections.PERMISSIONS].create_index([("code", ASCENDING)], unique=True, name="idx_perms_code_unique")
    db[Collections.PERMISSIONS].create_index([("module", ASCENDING), ("source", ASCENDING)], name="idx_perms_module_source")

    # log.info("Phase 3 indexes ensured.")

    # =============================================================
    # Phase 4 — Money
    # =============================================================

    # invoices
    db[Collections.INVOICES].create_index([("invoice_number", ASCENDING)], unique=True, name="idx_invoice_number")
    db[Collections.INVOICES].create_index([("payer_id", ASCENDING), ("status", ASCENDING)], name="idx_invoice_payer_status")
    db[Collections.INVOICES].create_index([("issuer_id", ASCENDING), ("status", ASCENDING)], name="idx_invoice_issuer_status")
    db[Collections.INVOICES].create_index([("reference_type", ASCENDING), ("reference_id", ASCENDING)], name="idx_invoice_ref")

    # payments
    db[Collections.PAYMENTS].create_index([("payment_reference", ASCENDING)], unique=True, name="idx_payment_ref")
    db[Collections.PAYMENTS].create_index([("invoice_id", ASCENDING)], name="idx_payment_invoice")
    db[Collections.PAYMENTS].create_index([("payer_id", ASCENDING), ("status", ASCENDING)], name="idx_payment_payer_status")
    db[Collections.PAYMENTS].create_index([("gateway_txn_id", ASCENDING)], name="idx_payment_gateway_txn", sparse=True)

    # AddisPay provider request/action events are filtered by payment in the admin detail view.
    db[Collections.PAYMENT_AUDIT_LOGS].create_index(
        [("payment_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_payment_audit_payment_time",
        sparse=True,
    )

    # refunds
    db[Collections.REFUNDS].create_index([("payment_id", ASCENDING)], name="idx_refund_payment")
    db[Collections.REFUNDS].create_index([("status", ASCENDING)], name="idx_refund_status")

    # wallets
    db[Collections.WALLETS].create_index([("user_id", ASCENDING)], unique=True, name="idx_wallet_user")
    db[Collections.WALLETS].create_index([("status", ASCENDING)], name="idx_wallet_status")

    # wallet_transactions (immutable ledger)
    db[Collections.WALLET_TRANSACTIONS].create_index([("transaction_ref", ASCENDING)], unique=True, name="idx_wtx_ref")
    db[Collections.WALLET_TRANSACTIONS].create_index([("wallet_id", ASCENDING), ("created_at", DESCENDING)], name="idx_wtx_wallet_time")
    db[Collections.WALLET_TRANSACTIONS].create_index([("user_id", ASCENDING)], name="idx_wtx_user")
    db[Collections.WALLET_TRANSACTIONS].create_index([("reference_type", ASCENDING), ("reference_id", ASCENDING)], name="idx_wtx_ref_lookup")

    # withdrawal_requests
    db[Collections.WITHDRAWAL_REQUESTS].create_index([("lawyer_id", ASCENDING), ("status", ASCENDING)], name="idx_wd_lawyer_status")
    db[Collections.WITHDRAWAL_REQUESTS].create_index([("status", ASCENDING), ("created_at", DESCENDING)], name="idx_wd_status_time")

    # wallet_balance_snapshots
    db["wallet_balance_snapshots"].create_index([("wallet_id", ASCENDING), ("created_at", DESCENDING)], name="idx_snap_wallet_time")

    # log.info("Phase 4 indexes ensured.")

        # Loyalty
    db[Collections.LOYALTY_TIERS].create_index([("name", ASCENDING)], unique=True, name="idx_tier_name")
    db[Collections.LOYALTY_TIERS].create_index([("min_points", ASCENDING)], name="idx_tier_min")

    db[Collections.LOYALTY_PROFILES].create_index([("user_id", ASCENDING)], unique=True, name="idx_loyalty_user")

    db[Collections.LOYALTY_TRANSACTIONS].create_index(
        [("transaction_ref", ASCENDING)], unique=True, name="idx_ltx_ref",
    )
    db[Collections.LOYALTY_TRANSACTIONS].create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_ltx_user_time",
    )


        # Ratings
    db[Collections.RATINGS].create_index(
        [("rater_id", ASCENDING), ("interaction_type", ASCENDING), ("interaction_id", ASCENDING)],
        unique=True, name="idx_rating_unique",
    )
    db[Collections.RATINGS].create_index(
        [("ratee_id", ASCENDING), ("status", ASCENDING)], name="idx_rating_ratee",
    )
    db[Collections.RATINGS].create_index([("created_at", DESCENDING)], name="idx_rating_created")

    db[Collections.RATING_RESPONSES].create_index(
        [("rating_id", ASCENDING)], unique=True, name="idx_rating_resp_unique",
    )
    db[Collections.RATING_MODERATIONS].create_index(
        [("rating_id", ASCENDING), ("created_at", DESCENDING)], name="idx_rmod_rating",
    )
    db[Collections.RATING_REPORTS].create_index(
        [("rating_id", ASCENDING), ("reporter_id", ASCENDING)],
        unique=True, name="idx_rrep_unique",
    )
    db[Collections.RATING_REPORTS].create_index([("status", ASCENDING)], name="idx_rrep_status")

    db[Collections.EVENTS].create_index([("start_at", ASCENDING)], name="idx_event_start")
    db[Collections.EVENTS].create_index([("status", ASCENDING)], name="idx_event_status")
    db[Collections.EVENTS].create_index([("organizer_id", ASCENDING)], name="idx_event_organizer")

    db[Collections.EVENT_REGISTRATIONS].create_index(
        [("event_id", ASCENDING), ("user_id", ASCENDING)],
        unique=True, name="idx_evtreg_unique",
    )
    db[Collections.EVENT_REGISTRATIONS].create_index([("status", ASCENDING)], name="idx_evtreg_status")

    db[Collections.EVENT_CERTIFICATES].create_index(
        [("event_id", ASCENDING), ("user_id", ASCENDING)],
        unique=True, name="idx_evtcert_unique",
    )


    db[Collections.PODCASTS].create_index([("publisher_id", ASCENDING)], name="idx_podcast_publisher")
    db[Collections.PODCASTS].create_index([("category_id", ASCENDING)], name="idx_podcast_category")

    db[Collections.PODCAST_EPISODES].create_index(
        [("podcast_id", ASCENDING), ("episode_number", ASCENDING)],
        unique=True, name="idx_podeep_unique",
    )

    db[Collections.MEDIA_CONTENT].create_index([("publisher_id", ASCENDING)], name="idx_media_publisher")
    db[Collections.MEDIA_CONTENT].create_index([("tags", ASCENDING)], name="idx_media_tags")
    db[Collections.MEDIA_CONTENT].create_index([("category_id", ASCENDING)], name="idx_media_category")

    db[Collections.MEDIA_CATEGORIES].create_index([("name", ASCENDING)], unique=True, name="idx_mediacat_name")

    db[Collections.MEDIA_BOOKMARKS].create_index(
        [("user_id", ASCENDING), ("media_type", ASCENDING), ("media_id", ASCENDING)],
        unique=True, name="idx_bookmark_unique",
    )

    db[Collections.MEDIA_PLAYLISTS].create_index([("user_id", ASCENDING)], name="idx_playlist_user")


    db[Collections.COURSES].create_index([("instructor_id", ASCENDING)], name="idx_course_instructor")
    db[Collections.COURSES].create_index([("status", ASCENDING)], name="idx_course_status")
    db[Collections.COURSES].create_index([("target_audience", ASCENDING)], name="idx_course_audience")

    db[Collections.COURSE_MODULES].create_index(
        [("course_id", ASCENDING), ("order_index", ASCENDING)], name="idx_cmod_order",
    )
    db[Collections.COURSE_LESSONS].create_index(
        [("module_id", ASCENDING), ("order_index", ASCENDING)], name="idx_clesson_order",
    )
    db[Collections.COURSE_ENROLLMENTS].create_index(
        [("course_id", ASCENDING), ("user_id", ASCENDING)], unique=True, name="idx_enroll_unique",
    )
    db[Collections.COURSE_ENROLLMENTS].create_index(
        [("user_id", ASCENDING), ("status", ASCENDING)], name="idx_enroll_user_status",
    )
    db[Collections.COURSE_PROGRESS].create_index(
        [("enrollment_id", ASCENDING), ("lesson_id", ASCENDING)], unique=True, name="idx_progress_unique",
    )
    db[Collections.COURSE_CERTIFICATES].create_index(
        [("course_id", ASCENDING), ("user_id", ASCENDING)], unique=True, name="idx_coursecert_unique",
    )


    db[Collections.LAWYER_CREDENTIALS].create_index(
        [("lawyer_id", ASCENDING), ("verification_status", ASCENDING)],
        name="idx_cred_lawyer_status",
    )
    db[Collections.LAWYER_CREDENTIALS].create_index(
        [("storage_mode", ASCENDING)], name="idx_cred_storage_mode",
    )
    db[Collections.LAWYER_CREDENTIALS].create_index(
        [("external_source", ASCENDING)], sparse=True, name="idx_cred_external_source",
    )


    # db[Collections.LAWYER_CREDENTIALS].create_index(
    #     [("lawyer_id", ASCENDING), ("verification_status", ASCENDING)],
    #     name="idx_cred_lawyer_status",
    # )
    db[Collections.LAWYER_PUBLICATIONS].create_index(
        [("lawyer_id", ASCENDING), ("publication_type", ASCENDING)],
        name="idx_pub_lawyer_type",
    )
    db[Collections.SERVICE_OFFERINGS].create_index(
        [("lawyer_id", ASCENDING), ("is_active", ASCENDING)], name="idx_so_lawyer_active",
    )
    db[Collections.SERVICE_OFFERINGS].create_index([("category_id", ASCENDING)], name="idx_so_category")

    db[Collections.SERVICE_REQUESTS].create_index(
        [("customer_id", ASCENDING), ("status", ASCENDING)], name="idx_sr_customer_status",
    )
    db[Collections.SERVICE_REQUESTS].create_index(
        [("customer_id", ASCENDING), ("created_at", DESCENDING)], name="idx_sr_customer_created",
    )
    db[Collections.SERVICE_REQUESTS].create_index(
        [("lawyer_id", ASCENDING), ("status", ASCENDING)], name="idx_sr_lawyer_status",
    )
    db[Collections.SERVICE_REQUESTS].create_index(
        [("lawyer_id", ASCENDING), ("created_at", DESCENDING)], name="idx_sr_lawyer_created",
    )
    db[Collections.SERVICE_REQUESTS].create_index(
        [("service_offering_id", ASCENDING)], name="idx_sr_offering",
    )

    db[Collections.MEDIA_CATEGORIES].create_index(
        [("name", ASCENDING), ("deleted_at", ASCENDING)],
        unique=True, sparse=True, name="idx_mediacat_name_active",
    )

    # =============================================================
    # Phase 5B — AI / RAG
    # =============================================================
    db[Collections.AI_EMBEDDINGS].create_index(
        [("source_type", ASCENDING), ("source_id", ASCENDING)],
        name="idx_embedding_source",
    )
    db[Collections.AI_EMBEDDINGS].create_index(
        [("owner_id", ASCENDING), ("source_type", ASCENDING)],
        name="idx_embedding_owner",
    )
    db[Collections.AI_QUERY_LOGS].create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_aiquery_user_time",
    )
    db[Collections.AI_DOCUMENT_ANALYSIS].create_index(
        [("document_id", ASCENDING)], unique=True, name="idx_aidoc_unique",
    )
    db[Collections.AI_CASE_SUMMARIES].create_index(
        [("case_id", ASCENDING)], unique=True, name="idx_aicase_unique",
    )
    db[Collections.AI_DRAFTS].create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_aidraft_user_time",
    )
    # ---------- AI module system ----------
    from pymongo import ASCENDING as A, DESCENDING as D
    db[Collections.AI_MODULE_CONFIGS].create_index(
        [("module_key", A), ("scope_type", A), ("scope_id", A)],
        unique=True, name="ux_ai_module_scope",
    )
    db[Collections.AI_MODULE_CONFIGS].create_index(
        [("scope_type", A), ("scope_id", A)], name="ix_ai_module_scope",
    )
    db[Collections.AI_USAGE_EVENTS].create_index(
        [("user_id", A), ("created_at", D)], name="ix_ai_usage_user")
    db[Collections.AI_USAGE_EVENTS].create_index(
        [("module_key", A), ("created_at", D)], name="ix_ai_usage_module")
    db[Collections.AI_USAGE_EVENTS].create_index(
        [("org_id", A), ("created_at", D)], name="ix_ai_usage_org")

    # ---------- Phase 2: public law ----------
    db[Collections.SHARED_LEGAL_CORPUS].create_index(
        [("source_type", A), ("source_id", A)], unique=True, name="ux_public_law",
    )
    db[Collections.SHARED_LEGAL_CORPUS].create_index(
        [("metadata.published_date", D)], name="ix_public_law_date")

    # ---------- Phase 5: predictions ----------
    db[Collections.AI_PREDICTIONS].create_index(
        [("case_id", A), ("kind", A)], unique=True, name="ux_ai_pred_case")
    db[Collections.AI_PREDICTIONS].create_index(
        [("created_at", D)], name="ix_ai_pred_date")

    

# Auto-close on process exit
atexit.register(lambda: MongoDB._instance and MongoDB._instance.close())
