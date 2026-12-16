"""
Generators for human-readable business IDs (SRS FR-2, FR-14).
Format: PREFIX-YYYYMMDD-XXXXXX (e.g. CASE-20261001-4F8KQ2)
"""

from __future__ import annotations

import secrets
import string
from datetime import datetime, timezone

_ALPHABET = string.ascii_uppercase + string.digits


def _random_suffix(n: int = 6) -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(n))


def _date_part() -> str:
    return datetime.now(timezone.utc).strftime("%Y%m%d")


def generate_case_number() -> str:
    return f"CASE-{_date_part()}-{_random_suffix()}"


def generate_appointment_number() -> str:
    return f"APPT-{_date_part()}-{_random_suffix()}"


def generate_consultation_number() -> str:
    return f"CONS-{_date_part()}-{_random_suffix()}"


def generate_invoice_number() -> str:
    return f"INV-{_date_part()}-{_random_suffix()}"


def generate_payment_reference() -> str:
    return f"PAY-{_date_part()}-{_random_suffix(8)}"


def generate_wallet_txn_ref() -> str:
    return f"WTX-{_date_part()}-{_random_suffix(8)}"


def generate_loyalty_txn_ref() -> str:
    return f"LTX-{_date_part()}-{_random_suffix(8)}"