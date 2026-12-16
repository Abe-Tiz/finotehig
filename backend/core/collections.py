"""
Central registry of all MongoDB collection names.
Prevents typo-driven bugs across the codebase (SRS §3 all modules).
"""


class Collections:
    # Phase 1 — Foundation
    USERS = "users"
    ROLES = "roles"
    PERMISSIONS = "permissions"
    ROLE_PERMISSIONS = "role_permissions"
    USER_ROLES = "user_roles"
    SETTINGS = "settings"
    PAYMENT_TOGGLE_LOGS = "payment_toggle_logs"
    AUDIT_LOGS = "audit_logs"
    KYC_VERIFICATIONS = "kyc_verifications"

    # Profiles
    LAWYER_PROFILES = "lawyer_profiles"
    CUSTOMER_PROFILES = "customer_profiles"

    # Phase 2 — Core Legal
    CASES = "cases"
    CASE_CATEGORIES = "case_categories"
    CASE_NOTES = "case_notes"
    CASE_TIMELINE_EVENTS = "case_timeline_events"
    AVAILABILITY_SLOTS = "availability_slots"
    APPOINTMENTS = "appointments"
    DOCUMENT_FOLDERS = "document_folders"
    DOCUMENTS = "documents"
    DOCUMENT_VERSIONS = "document_versions"
    DOCUMENT_SHARES = "document_shares"
    DOCUMENT_ACCESS_LOGS = "document_access_logs"
    LOYALTY_PROCESSED_EVENTS = "loyalty_processed_events"

    # Phase 3 — Engagement
    CONSULTATIONS = "consultations"
    CONSULTATION_MESSAGES = "consultation_messages"
    CONSULTATION_TRANSCRIPTS = "consultation_transcripts"
    SEARCH_HISTORY = "search_history"
    FAVORITE_LAWYERS = "favorite_lawyers"

    # Phase 4 — Money
    INVOICES = "invoices"
    PAYMENTS = "payments"
    REFUNDS = "refunds"
    WALLETS = "wallets"
    WALLET_TRANSACTIONS = "wallet_transactions"
    WITHDRAWAL_REQUESTS = "withdrawal_requests"

    # Phase 5 — Growth
    LOYALTY_TIERS = "loyalty_tiers"
    LOYALTY_PROFILES = "loyalty_profiles"
    LOYALTY_TRANSACTIONS = "loyalty_transactions"
    LOYALTY_RULES = "loyalty_rules"
    RATINGS = "ratings"
    RATING_RESPONSES = "rating_responses"
    RATING_MODERATIONS = "rating_moderations"
    RATING_REPORTS = "rating_reports"
    NOTIFICATIONS = "notifications"
    NOTIFICATION_TEMPLATES = "notification_templates"
    EVENTS = "events"
    EVENT_REGISTRATIONS = "event_registrations"
    EVENT_CERTIFICATES = "event_certificates"
    PODCASTS = "podcasts"
    PODCAST_EPISODES = "podcast_episodes"
    MEDIA_CONTENT = "media_content"
    MEDIA_CATEGORIES = "media_categories"
    MEDIA_BOOKMARKS = "media_bookmarks"
    MEDIA_PLAYLISTS = "media_playlists"
    COURSES = "courses"
    COURSE_MODULES = "course_modules"
    COURSE_LESSONS = "course_lessons"
    COURSE_ENROLLMENTS = "course_enrollments"
    COURSE_PROGRESS = "course_progress"
    COURSE_QUIZZES = "course_quizzes"
    COURSE_QUIZ_ATTEMPTS = "course_quiz_attempts"
    COURSE_CERTIFICATES = "course_certificates"
    COURSE_RATINGS = "course_ratings"
    LAWYER_CREDENTIALS = "lawyer_credentials"
    CREDENTIAL_VERIFICATIONS = "credential_verifications"
    LAWYER_PUBLICATIONS = "lawyer_publications"
    SERVICE_OFFERINGS = "service_offerings"
    SERVICE_REQUESTS = "service_requests"
    SUPPORT_TICKETS = "support_tickets"
    CONTACT_MESSAGES = "contact_messages"

    # AI / RAG (Phase 5B)
    AI_DOCUMENT_ANALYSIS = "ai_document_analysis"
    AI_CASE_SUMMARIES = "ai_case_summaries"
    AI_DRAFTS = "ai_drafts"
    AI_MATCH_SCORES = "ai_match_scores"
    AI_EMBEDDINGS = "ai_embeddings"
    AI_QUERY_LOGS = "ai_query_logs"

    LEGAL_DOCUMENTS = "legal_documents"
    LEGAL_CATEGORIES = "legal_categories"

    # AI module system (Phase 5B extension)
    AI_MODULE_CONFIGS   = "ai_module_configs"
    AI_USAGE_EVENTS     = "ai_usage_events"
    SHARED_LEGAL_CORPUS = "shared_legal_corpus"
    AI_PREDICTIONS      = "ai_predictions"

    #  Billing & Subscriptions
    PAYMENTS = "payments"
    WITHDRAWALS = "withdrawals"
    REFUNDS = "refunds"
    ADDISPAY_WEBHOOK_LOGS = "addispay_webhook_logs"
    PAYMENT_AUDIT_LOGS = "payment_audit_logs"
