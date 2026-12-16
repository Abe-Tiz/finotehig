"""Unit tests for auth — SRS FR-60, FR-65, FR-66."""

import pytest

from core.exceptions import ConflictError
from services import auth_service


class TestAuth:
    def test_register_creates_user(self, app):
        result = auth_service.register(
            email="t1@example.com",
            phone="+251911000001",
            password="SecurePass123",
            full_name="Test User",
            user_type="customer",
        )
        assert "access_token" in result
        assert result["user"]["email"] == "t1@example.com"

    def test_duplicate_email_rejected(self, app):
        auth_service.register(
            email="dup@example.com",
            phone="+251911000002",
            password="SecurePass123",
            full_name="First",
            user_type="customer",
        )
        with pytest.raises(ConflictError):
            auth_service.register(
                email="dup@example.com",
                phone="+251911000003",
                password="SecurePass123",
                full_name="Second",
                user_type="customer",
            )