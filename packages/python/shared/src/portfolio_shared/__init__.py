# src/portfolio_shared/__init__.py
"""
portfolio_shared - Shared utilities for portfolio projects.
"""

from portfolio_shared.config import settings
from portfolio_shared.database import get_db, engine, Base
from portfolio_shared.redis import get_redis
from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.logging import setup_logging, get_logger
from portfolio_shared.metrics import setup_metrics, get_metrics
from portfolio_shared.tracing import setup_tracing, get_tracer
from portfolio_shared.auth import (
    create_access_token,
    verify_token,
    get_current_user,
    get_password_hash,
    verify_password,
)
from portfolio_shared.pagination import paginate, PageParams, CursorParams
from portfolio_shared.exceptions import (
    AppException,
    NotFoundError,
    ConflictError,
    UnauthorizedError,
    ForbiddenError,
    ValidationError,
    ExternalServiceError,
    RateLimitError,
    register_exception_handlers,
)

__all__ = [
    "settings",
    "get_db",
    "engine",
    "Base",
    "get_redis",
    "create_celery_app",
    "setup_logging",
    "get_logger",
    "setup_metrics",
    "get_metrics",
    "setup_tracing",
    "get_tracer",
    "create_access_token",
    "verify_token",
    "get_current_user",
    "get_password_hash",
    "verify_password",
    "paginate",
    "PageParams",
    "CursorParams",
    "AppException",
    "NotFoundError",
    "ConflictError",
    "UnauthorizedError",
    "ForbiddenError",
    "ValidationError",
    "ExternalServiceError",
    "RateLimitError",
    "register_exception_handlers",
]

__version__ = "0.1.0"