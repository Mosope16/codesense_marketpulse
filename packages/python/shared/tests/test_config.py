# tests/test_config.py
"""Tests for portfolio_shared.config module."""

import os
from unittest.mock import patch

import pytest
from pydantic import ValidationError

from portfolio_shared.config import Settings


class TestSettings:
    """Test Settings configuration."""

    def test_default_values(self):
        """Test default configuration values."""
        with patch.dict(os.environ, {}, clear=True):
            settings = Settings(_env_file=None)
            assert settings.app_name == "Portfolio Platform"
            assert settings.environment == "development"
            assert settings.debug is True
            assert settings.log_level == "INFO"
            assert (
                str(settings.database_url)
                == "postgresql+asyncpg://postgres:postgres@localhost:5432/portfolio"
            )
            assert str(settings.redis_url) == "redis://localhost:6379/0"
            assert str(settings.celery_broker_url) == "redis://localhost:6379/1"
            assert str(settings.celery_result_backend) == "redis://localhost:6379/2"
            assert settings.jwt_secret_key == "dev-secret-change-in-production"
            assert settings.jwt_algorithm == "HS256"
            assert settings.access_token_expire_minutes == 30
            assert settings.refresh_token_expire_days == 7

    def test_default_llm_model(self):
        with patch.dict(os.environ, {}, clear=True):
            settings = Settings(_env_file=None)
        assert settings.default_llm_model == "claude-sonnet-5-5"

    def test_environment_override(self):
        """Test environment variable overrides."""
        with patch.dict(
            os.environ,
            {
                "APP_NAME": "Test App",
                "ENVIRONMENT": "production",
                "DEBUG": "false",
                "LOG_LEVEL": "DEBUG",
                "DATABASE_URL": "postgresql://test:test@localhost:5432/test",
                "REDIS_URL": "redis://localhost:6380/0",
                "SECRET_KEY": "super-secret-key-with-at-least-32-bytes",
                "GITHUB_WEBHOOK_SECRET": "prod-webhook-secret",
                "GITHUB_CLIENT_SECRET": "prod-client-secret",
                "GITHUB_PRIVATE_KEY": "prod-private-key",
            },
            clear=True,
        ):
            settings = Settings()
            assert settings.app_name == "Test App"
            assert settings.environment == "production"
            assert settings.debug is False
            assert settings.log_level == "DEBUG"
            assert str(settings.database_url) == "postgresql://test:test@localhost:5432/test"
            assert str(settings.redis_url) == "redis://localhost:6380/0"
            assert settings.jwt_secret_key == "super-secret-key-with-at-least-32-bytes"

    def test_production_rejects_default_secrets_and_debug(self):
        """Production must reject debug=True and insecure default secrets."""
        with patch.dict(
            os.environ,
            {
                "ENVIRONMENT": "production",
                "DEBUG": "false",
                "REQUIRE_GITHUB_SECRETS": "true",
                "SECRET_KEY": "super-secret-key",
            },
            clear=True,
        ):
            with pytest.raises(ValidationError, match="GITHUB_WEBHOOK_SECRET"):
                Settings(_env_file=None)

        with patch.dict(
            os.environ,
            {
                "ENVIRONMENT": "production",
                "DEBUG": "false",
                "SECRET_KEY": "too-short-secret",
                "GITHUB_WEBHOOK_SECRET": "prod-webhook-secret",
                "GITHUB_CLIENT_SECRET": "prod-client-secret",
                "GITHUB_PRIVATE_KEY": "prod-private-key",
            },
            clear=True,
        ):
            with pytest.raises(ValidationError, match="at least 32 bytes"):
                Settings(_env_file=None)

        with patch.dict(
            os.environ,
            {
                "ENVIRONMENT": "production",
                "DEBUG": "false",
                "SECRET_KEY": "a" * 32,
                "GITHUB_WEBHOOK_SECRET": "prod-webhook-secret",
                "GITHUB_CLIENT_SECRET": "prod-client-secret",
                "GITHUB_PRIVATE_KEY": "prod-private-key",
            },
            clear=True,
        ):
            with pytest.raises(ValidationError, match="higher entropy"):
                Settings(_env_file=None)

        with patch.dict(
            os.environ,
            {
                "ENVIRONMENT": "production",
                "DEBUG": "true",
                "SECRET_KEY": "super-secret-key-with-at-least-32-bytes",
                "GITHUB_WEBHOOK_SECRET": "prod-webhook-secret",
                "GITHUB_CLIENT_SECRET": "prod-client-secret",
                "GITHUB_PRIVATE_KEY": "prod-private-key",
            },
            clear=True,
        ):
            with pytest.raises(ValidationError, match="DEBUG must be false"):
                Settings(_env_file=None)

    def test_environment_validation(self):
        """Test environment validation."""
        with patch.dict(os.environ, {"ENVIRONMENT": "invalid"}, clear=True):
            with pytest.raises(ValidationError) as exc_info:
                Settings()
            assert "environment" in str(exc_info.value).lower()

    def test_log_level_validation(self):
        """Test log level validation."""
        with patch.dict(os.environ, {"LOG_LEVEL": "INVALID"}, clear=True):
            with pytest.raises(ValidationError) as exc_info:
                Settings()
            assert "log_level" in str(exc_info.value).lower()

    def test_database_url_validation(self):
        """Test database URL validation."""
        with patch.dict(os.environ, {"DATABASE_URL": "invalid-url"}, clear=True):
            with pytest.raises(ValidationError) as exc_info:
                Settings()
            assert "database_url" in str(exc_info.value).lower()

    def test_redis_url_validation(self):
        """Test Redis URL validation."""
        with patch.dict(os.environ, {"REDIS_URL": "invalid-url"}, clear=True):
            with pytest.raises(ValidationError) as exc_info:
                Settings()
            assert "redis_url" in str(exc_info.value).lower()

    def test_cors_origins_parsing(self):
        """Test CORS origins parsing from comma-separated string."""
        with patch.dict(
            os.environ, {"CORS_ORIGINS": "http://localhost:3000,http://localhost:3001"}, clear=True
        ):
            settings = Settings()
            assert settings.cors_origins == ["http://localhost:3000", "http://localhost:3001"]
            assert settings.cors_origins_raw == "http://localhost:3000,http://localhost:3001"

    def test_cors_origins_empty(self):
        """Test CORS origins with empty string."""
        with patch.dict(os.environ, {"CORS_ORIGINS": ""}, clear=True):
            settings = Settings()
            assert settings.cors_origins == []
            assert settings.cors_origins_raw == ""

    def test_otel_settings(self):
        """Test OpenTelemetry settings."""
        with patch.dict(
            os.environ,
            {
                "OTEL_ENABLED": "true",
                "OTEL_SERVICE_NAME": "test-service",
                "OTEL_EXPORTER_OTLP_ENDPOINT": "http://localhost:4317",
            },
            clear=True,
        ):
            settings = Settings()
            assert settings.otel_enabled is True
            assert settings.otel_service_name == "test-service"
            assert settings.otel_exporter_otlp_endpoint == "http://localhost:4317"

    def test_github_settings(self):
        """Test GitHub integration settings."""
        with patch.dict(
            os.environ,
            {
                "GITHUB_APP_ID": "12345",
                "GITHUB_PRIVATE_KEY": "test-key",
                "GITHUB_WEBHOOK_SECRET": "webhook-secret",
            },
            clear=True,
        ):
            settings = Settings()
            assert settings.github_app_id == 12345
            assert settings.github_private_key == "test-key"
            assert settings.github_webhook_secret == "webhook-secret"

    def test_market_data_settings(self):
        """Test market data provider settings."""
        with patch.dict(
            os.environ,
            {
                "TWELVE_DATA_API_KEY": "twelve-key",
                "ALPHA_VANTAGE_API_KEY": "av-key",
                "POLYGON_API_KEY": "polygon-key",
                "FINNHUB_API_KEY": "finnhub-key",
                "NEWS_API_KEY": "news-key",
                "YAHOO_FINANCE_ENABLED": "false",
                "MARKET_DATA_SYMBOLS": '["AAPL","MSFT"]',
                "INGESTION_INTERVAL_SECONDS": "30",
            },
            clear=True,
        ):
            settings = Settings()
            assert settings.twelve_data_api_key == "twelve-key"
            assert settings.alpha_vantage_api_key == "av-key"
            assert settings.polygon_api_key == "polygon-key"
            assert settings.finnhub_api_key == "finnhub-key"
            assert settings.news_api_key == "news-key"
            assert settings.yahoo_finance_enabled is False
            assert settings.market_data_symbols == ["AAPL", "MSFT"]
            assert settings.ingestion_interval_seconds == 30

    def test_llm_settings(self):
        """Test LLM provider settings."""
        with patch.dict(
            os.environ,
            {
                "OPENAI_API_KEY": "openai-key",
                "ANTHROPIC_API_KEY": "anthropic-key",
                "LLM_API_KEY": "shared-key",
                "DEFAULT_LLM_PROVIDER": "anthropic",
                "DEFAULT_LLM_MODEL": "claude-3-5-sonnet",
                "LLM_MAX_TOKENS": "2048",
                "LLM_TEMPERATURE": "0.2",
            },
            clear=True,
        ):
            settings = Settings()
            assert settings.llm_api_key == "shared-key"
            assert settings.openai_api_key == "openai-key"
            assert settings.anthropic_api_key == "anthropic-key"
            assert settings.default_llm_provider == "anthropic"
            assert settings.default_llm_model == "claude-3-5-sonnet"
            assert settings.llm_max_tokens == 2048
            assert settings.llm_temperature == 0.2
