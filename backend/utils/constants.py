"""Shared constants (Phase 1)."""

USER_TYPES = ("lawyer", "customer", "admin", "support")
USER_STATUSES = ("pending", "active", "suspended", "deactivated")
KYC_STATUSES = ("none", "pending", "verified", "rejected")

DEFAULT_PAGE_SIZE = 10
MAX_PAGE_SIZE = 100

SUPPORTED_LANGUAGES = ("en", "am")

PAYMENT_SCOPES = ("global", "consultation", "appointment", "case_service")