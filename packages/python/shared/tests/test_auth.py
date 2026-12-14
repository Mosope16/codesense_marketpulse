# tests/test_auth.py
"""Tests for portfolio_shared.auth module."""
from datetime import timedelta

import pytest

from portfolio_shared.auth import (
    create_access_token,
    verify_token,
    get_password_hash,
    verify_password,
    TokenData,
)


class TestAuth:
    """Test authentication utilities."""

    def test_create_access_token(self):
        """Test JWT token creation."""
        data = {"sub": "user123", "email": "test@example.com"}
        token = create_access_token(data)
        assert isinstance(token, str)
        assert len(token) > 0
        # JWT has 3 parts separated by dots
        assert len(token.split(".")) == 3

    def test_create_access_token_with_expiry(self):
        """Test JWT token creation with custom expiry."""
        data = {"sub": "user123"}
        expires_delta = timedelta(minutes=60)
        token = create_access_token(data, expires_delta)
        assert isinstance(token, str)

    def test_verify_token_valid(self):
        """Test verifying a valid token."""
        data = {"sub": "user123", "email": "test@example.com"}
        token = create_access_token(data)
        token_data = verify_token(token)
        assert isinstance(token_data, TokenData)
        assert token_data.sub == "user123"
        assert token_data.email == "test@example.com"

    def test_verify_token_invalid(self):
        """Test verifying an invalid token."""
        with pytest.raises(Exception) as exc_info:
            verify_token("invalid.token.string")
        assert "Invalid token" in str(exc_info.value) or "Could not validate" in str(exc_info.value)

    def test_verify_token_expired(self):
        """Test verifying an expired token."""
        data = {"sub": "user123"}
        # Create token that expires immediately
        token = create_access_token(data, timedelta(seconds=-1))
        with pytest.raises(Exception) as exc_info:
            verify_token(token)
        assert "expired" in str(exc_info.value).lower() or "Invalid token" in str(exc_info.value)

    def test_get_password_hash(self):
        """Test password hashing."""
        password = "secure_password_123"
        hashed = get_password_hash(password)
        assert isinstance(hashed, str)
        assert len(hashed) > 0
        assert hashed != password
        # bcrypt hash starts with $2b$
        assert hashed.startswith("$2b$")

    def test_verify_password_correct(self):
        """Test verifying correct password."""
        password = "secure_password_123"
        hashed = get_password_hash(password)
        assert verify_password(password, hashed) is True

    def test_verify_password_incorrect(self):
        """Test verifying incorrect password."""
        password = "secure_password_123"
        wrong_password = "wrong_password"
        hashed = get_password_hash(password)
        assert verify_password(wrong_password, hashed) is False

    def test_verify_password_different_hashes(self):
        """Test that different passwords produce different hashes."""
        password = "same_password"
        hash1 = get_password_hash(password)
        hash2 = get_password_hash(password)
        # bcrypt uses salt, so hashes should be different
        assert hash1 != hash2
        # But both should verify correctly
        assert verify_password(password, hash1) is True
        assert verify_password(password, hash2) is True