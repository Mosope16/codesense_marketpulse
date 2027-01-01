# src/portfolio_shared/config.py
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import PostgresDsn, RedisDsn, Field, field_validator, model_validator
from typing import Optional


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
        populate_by_name=True,
    )

    # App
    app_name: str = Field(default="Portfolio Platform", alias="APP_NAME")
    environment: str = Field(default="development", alias="ENVIRONMENT")
    debug: bool = Field(default=True, alias="DEBUG")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    api_host: str = Field(default="0.0.0.0", alias="API_HOST")
    api_port: int = Field(default=8000, alias="API_PORT")

    # Database
    database_url: PostgresDsn = Field(
        default="postgresql+asyncpg://postgres:postgres@localhost:5432/portfolio",
        alias="DATABASE_URL",
    )
    timescaledb_url: Optional[PostgresDsn] = Field(default=None, alias="TIMESCALEDB_URL")

    # Redis
    redis_url: RedisDsn = Field(default="redis://localhost:6379/0", alias="REDIS_URL")
    redis_max_connections: int = Field(default=50, alias="REDIS_MAX_CONNECTIONS")

    # Celery
    celery_broker_url: Optional[RedisDsn] = Field(
        default="redis://localhost:6379/1", alias="CELERY_BROKER_URL"
    )
    celery_result_backend: Optional[RedisDsn] = Field(
        default="redis://localhost:6379/2", alias="CELERY_RESULT_BACKEND"
    )
    celery_task_track_started: bool = Field(default=True, alias="CELERY_TASK_TRACK_STARTED")
    celery_task_time_limit: int = Field(default=300, alias="CELERY_TASK_TIME_LIMIT")

    # Auth
    jwt_secret_key: str = Field(default="dev-secret-change-in-production", alias="SECRET_KEY")
    encryption_key: Optional[str] = Field(default=None, alias="ENCRYPTION_KEY")
    jwt_algorithm: str = Field(default="HS256", alias="ALGORITHM")
    access_token_expire_minutes: int = Field(default=30, alias="ACCESS_TOKEN_EXPIRE_MINUTES")
    refresh_token_expire_days: int = Field(default=7, alias="REFRESH_TOKEN_EXPIRE_DAYS")

    # CORS - store as string in env, parse to list via property
    cors_origins_raw: str = Field(default="", alias="CORS_ORIGINS")

    @property
    def cors_origins(self) -> list[str]:
        if not self.cors_origins_raw:
            return []
        return [origin.strip() for origin in self.cors_origins_raw.split(",")]

    # GitHub App
    github_app_id: Optional[int] = Field(default=12345, alias="GITHUB_APP_ID")
    github_private_key: Optional[str] = Field(
        default="test-private-key", alias="GITHUB_PRIVATE_KEY"
    )
    github_webhook_secret: Optional[str] = Field(
        default="test_secret", alias="GITHUB_WEBHOOK_SECRET"
    )
    github_client_id: Optional[str] = Field(default="test-client-id", alias="GITHUB_CLIENT_ID")
    github_client_secret: Optional[str] = Field(
        default="test-client-secret", alias="GITHUB_CLIENT_SECRET"
    )
    github_app_slug: Optional[str] = Field(default=None, alias="GITHUB_APP_SLUG")
    github_oauth_redirect_url: str = Field(
        default="http://localhost:8000/api/v1/github/oauth/callback",
        alias="GITHUB_OAUTH_REDIRECT_URL",
    )
    codesense_frontend_url: str = Field(
        default="http://localhost:3000", alias="CODESENSE_FRONTEND_URL"
    )
    notification_webhook_url: Optional[str] = Field(
        default=None, alias="NOTIFICATION_WEBHOOK_URL"
    )

    # Market Data
    twelve_data_api_key: Optional[str] = Field(default=None, alias="TWELVE_DATA_API_KEY")
    alpha_vantage_api_key: Optional[str] = Field(default=None, alias="ALPHA_VANTAGE_API_KEY")
    polygon_api_key: Optional[str] = Field(default=None, alias="POLYGON_API_KEY")
    finnhub_api_key: Optional[str] = Field(default=None, alias="FINNHUB_API_KEY")
    news_api_key: Optional[str] = Field(default=None, alias="NEWS_API_KEY")
    yahoo_finance_enabled: bool = Field(default=True, alias="YAHOO_FINANCE_ENABLED")
    market_data_symbols: list[str] = Field(
        default=["AAPL", "MSFT", "GOOGL", "AMZN", "NVDA"],
        alias="MARKET_DATA_SYMBOLS",
    )
    ingestion_interval_seconds: int = Field(
        default=60, ge=1, alias="INGESTION_INTERVAL_SECONDS"
    )

    # LLM
    llm_api_key: Optional[str] = Field(default=None, alias="LLM_API_KEY")
    openai_api_key: Optional[str] = Field(default=None, alias="OPENAI_API_KEY")
    anthropic_api_key: Optional[str] = Field(default=None, alias="ANTHROPIC_API_KEY")
    gemini_api_key: Optional[str] = Field(default=None, alias="GEMINI_API_KEY")
    default_llm_provider: str = Field(default="anthropic", alias="DEFAULT_LLM_PROVIDER")
    default_llm_model: str = Field(default="claude-sonnet-5-5", alias="DEFAULT_LLM_MODEL")
    llm_max_tokens: int = Field(default=4096, gt=0, alias="LLM_MAX_TOKENS")
    llm_temperature: float = Field(default=0.1, ge=0, le=2, alias="LLM_TEMPERATURE")

    # Observability
    otel_enabled: bool = Field(default=False, alias="OTEL_ENABLED")
    otel_service_name: str = Field(default="portfolio-platform", alias="OTEL_SERVICE_NAME")
    otel_exporter_otlp_endpoint: str = Field(
        default="http://localhost:4317", alias="OTEL_EXPORTER_OTLP_ENDPOINT"
    )

    @field_validator("environment", mode="before")
    @classmethod
    def validate_environment(cls, v: str) -> str:
        valid_environments = ["development", "staging", "production", "testing"]
        if v not in valid_environments:
            raise ValueError(f"environment must be one of {valid_environments}")
        return v

    @field_validator("log_level", mode="before")
    @classmethod
    def validate_log_level(cls, v: str) -> str:
        valid_levels = ["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"]
        if v.upper() not in valid_levels:
            raise ValueError(f"log_level must be one of {valid_levels}")
        return v.upper()

    # Feature flags
    require_github_secrets: bool = Field(default=False, alias="REQUIRE_GITHUB_SECRETS")

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        if self.environment == "production":
            if self.debug:
                raise ValueError("DEBUG must be false in production")
            checks: dict[str, tuple[str | None, tuple[str | None, ...]]] = {
                "SECRET_KEY": (self.jwt_secret_key, ("", "dev-secret-change-in-production")),
            }
            if self.require_github_secrets:
                checks.update(
                    {
                        "GITHUB_WEBHOOK_SECRET": (
                            self.github_webhook_secret,
                            (None, "", "test_secret"),
                        ),
                        "GITHUB_CLIENT_SECRET": (
                            self.github_client_secret,
                            (None, "", "test-client-secret"),
                        ),
                        "GITHUB_PRIVATE_KEY": (
                            self.github_private_key,
                            (None, "", "test-private-key"),
                        ),
                    }
                )
            invalid = [name for name, (val, defaults) in checks.items() if val in defaults]
            if invalid:
                raise ValueError(
                    f"Insecure default or missing secrets in production: {', '.join(invalid)}"
                )
            if len(self.jwt_secret_key.encode("utf-8")) < 32:
                raise ValueError("SECRET_KEY must be at least 32 bytes in production")
            if len(set(self.jwt_secret_key)) < 8:
                raise ValueError("SECRET_KEY must have higher entropy in production")
        return self


settings = Settings()
