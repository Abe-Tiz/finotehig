"""Pytest fixtures for Catchy Finote-hig backend."""

import os
import pytest
from mongomock import MongoClient as MockMongoClient

# Use test config BEFORE importing app
os.environ["FLASK_ENV"] = "testing"

from app import create_app  # noqa: E402
from core.database import MongoDB  # noqa: E402
from core.security import create_access_token  # noqa: E402


@pytest.fixture(scope="session")
def app():
    app = create_app("testing")
    yield app


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def mongo_mock(monkeypatch):
    """Replace real MongoDB with mongomock per test."""
    from pymongo import MongoClient
    mock_client = MockMongoClient()
    monkeypatch.setattr(MongoClient, "__new__", lambda cls, *a, **kw: mock_client)
    yield mock_client
    mock_client.drop_database("catchy_finote_hig_test")


@pytest.fixture()
def admin_token():
    return create_access_token(
        user_id="000000000000000000000001",
        roles=["admin"],
        permissions=["*"],
    )


@pytest.fixture()
def lawyer_token():
    return create_access_token(
        user_id="000000000000000000000002",
        roles=["lawyer"],
        permissions=[
            "case.create", "case.read", "case.update", "case.delete",
            "appointment.create", "appointment.read", "appointment.update",
            "document.create", "document.read", "document.update",
            "consultation.create", "consultation.read", "consultation.update",
            "lawyer.profile.read", "lawyer.profile.update",
            "search.lawyers",
        ],
    )


@pytest.fixture()
def customer_token():
    return create_access_token(
        user_id="000000000000000000000003",
        roles=["customer"],
        permissions=[
            "case.read",
            "appointment.create", "appointment.read", "appointment.update",
            "document.create", "document.read", "document.update",
            "consultation.create", "consultation.read", "consultation.update",
            "customer.profile.read", "customer.profile.update",
            "search.lawyers",
        ],
    )