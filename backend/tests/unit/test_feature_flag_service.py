"""Unit tests for payment toggle — SRS FR-83 → FR-89."""

import pytest

from core.exceptions import ValidationError
from core.feature_flags import (
    SCOPE_GLOBAL,
    is_payments_enabled,
    set_toggle,
)


class TestPaymentToggle:
    def test_default_is_off(self, app):
        assert is_payments_enabled(SCOPE_GLOBAL) is False

    def test_set_toggle_requires_reason(self, app):
        with pytest.raises(ValidationError):
            set_toggle(
                scope=SCOPE_GLOBAL,
                enabled=True,
                changed_by="000000000000000000000001",
                reason="",  # empty reason
            )

    def test_set_toggle_persists(self, app):
        set_toggle(
            scope=SCOPE_GLOBAL,
            enabled=True,
            changed_by="000000000000000000000001",
            reason="Enable for testing",
        )
        assert is_payments_enabled(SCOPE_GLOBAL) is True

    def test_invalid_scope_rejected(self, app):
        with pytest.raises(ValidationError):
            set_toggle(
                scope="bogus",
                enabled=True,
                changed_by="000000000000000000000001",
                reason="Invalid scope test",
            )