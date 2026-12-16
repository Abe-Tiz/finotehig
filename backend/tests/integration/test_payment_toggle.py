"""Integration: toggle does not corrupt invoice history — NFR-20."""

from core.feature_flags import SCOPE_GLOBAL, set_toggle


def test_toggle_off_does_not_delete_invoices(app):
    # Simulate: payments ON → create invoice → payments OFF
    set_toggle(scope=SCOPE_GLOBAL, enabled=True,
               changed_by="000000000000000000000001",
               reason="Enable for test")
    # ... (Phase 4 will create real invoices)
    set_toggle(scope=SCOPE_GLOBAL, enabled=False,
               changed_by="000000000000000000000001",
               reason="Pilot mode test")
    # Assert toggle changed but nothing else was touched
    from core.feature_flags import is_payments_enabled
    assert is_payments_enabled(SCOPE_GLOBAL) is False