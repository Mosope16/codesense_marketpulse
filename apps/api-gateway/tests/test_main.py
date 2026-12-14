"""Tests for API Gateway main application."""
import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture
def client():
    """Create test client."""
    app = create_app()
    return TestClient(app)


class TestHealthEndpoints:
    """Test health check endpoints."""

    def test_health_check(self, client):
        """Test basic health check endpoint."""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"

    def test_readiness_check(self, client):
        """Test readiness check endpoint."""
        response = client.get("/health/ready")
        assert response.status_code == 200
        data = response.json()
        # In test environment without DB, expect not_ready
        assert data["status"] in ("ready", "not_ready")
        assert "checks" in data
        assert "database" in data["checks"]

    def test_liveness_check(self, client):
        """Test liveness check endpoint."""
        response = client.get("/health/live")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "alive"


class TestAuthEndpoints:
    """Test authentication endpoints."""

    def test_register_endpoint_exists(self, client):
        """Test register endpoint exists."""
        response = client.post("/auth/register", json={
            "email": "test@example.com",
            "password": "securepassword123",
            "full_name": "Test User"
        })
        # Should not be 404
        assert response.status_code != 404

    def test_login_endpoint_exists(self, client):
        """Test login endpoint exists."""
        response = client.post("/auth/login", json={
            "email": "test@example.com",
            "password": "securepassword123"
        })
        # Should not be 404
        assert response.status_code != 404


class TestUserEndpoints:
    """Test user endpoints."""

    def test_list_users_requires_auth(self, client):
        """Test list users requires authentication."""
        response = client.get("/users/")
        # Should require auth (401 or 403)
        assert response.status_code in (401, 403)