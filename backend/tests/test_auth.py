"""Tests for X-API-Key authentication dependency and startup guard."""

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app


def test_api_key_disabled_when_empty(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    """When PAYWISE_API_KEY is empty, /api/* and /health/details are accessible."""
    monkeypatch.setenv("PAYWISE_API_KEY", "")
    get_settings.cache_clear()

    assert client.get("/health").status_code == 200
    assert client.get("/health/details").status_code == 200
    assert client.get("/api/invoices").status_code == 200
    assert client.get("/api/exceptions").status_code == 200


def test_api_key_required_when_configured(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    """When PAYWISE_API_KEY is set, protected routes return 401 without or with wrong key and 200 with right key."""
    monkeypatch.setenv("PAYWISE_API_KEY", "test-secret-key-123")
    get_settings.cache_clear()

    # /health stays open for Render health checks
    assert client.get("/health").status_code == 200

    for path in ("/health/details", "/api/invoices", "/api/exceptions"):
        assert client.get(path).status_code == 401
        assert client.get(path, headers={"X-API-Key": "wrong-key"}).status_code == 401
        assert client.get(path, headers={"X-API-Key": "test-secret-key-123"}).status_code == 200


def test_production_startup_fails_without_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    """APP_ENV=production with an empty PAYWISE_API_KEY must fail fast at startup."""
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("PAYWISE_API_KEY", "")
    get_settings.cache_clear()

    try:
        with pytest.raises(RuntimeError, match="PAYWISE_API_KEY"):
            with TestClient(app):
                pass
    finally:
        get_settings.cache_clear()
