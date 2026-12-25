# apps/codesense-api-gateway/app/main.py
"""FastAPI application entry point for CodeSense API Gateway."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from portfolio_shared.config import settings
from portfolio_shared.database import Base, engine
from portfolio_shared.exceptions import register_exception_handlers
from portfolio_shared.logging import get_logger, setup_logging
from portfolio_shared.metrics import setup_metrics
from portfolio_shared.tracing import setup_tracing

from app.accounts import models as account_models  # noqa: F401
from app.github.router import router as github_router
from app.review.router import router as review_router

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    # Startup
    setup_logging()
    setup_tracing("codesense-api-gateway")
    setup_metrics()

    logger.info("application_starting", environment=settings.environment)

    # Create database tables (in production, use Alembic migrations)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    logger.info("application_started")

    yield

    # Shutdown
    logger.info("application_shutting_down")
    await engine.dispose()
    logger.info("application_shutdown_complete")


def create_app() -> FastAPI:
    """Create and configure FastAPI application."""
    app = FastAPI(
        title="CodeSense API Gateway",
        version="0.1.0",
        description="GitHub App webhook handler and API for AI-powered code reviews",
        docs_url="/docs" if settings.debug else None,
        redoc_url="/redoc" if settings.debug else None,
        openapi_url="/openapi.json" if settings.debug else None,
        lifespan=lifespan,
    )

    # CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register exception handlers
    register_exception_handlers(app)

    # Include routers
    app.include_router(github_router, prefix="/api/v1")
    app.include_router(review_router, prefix="/api/v1")

    @app.get("/health")
    async def health_check():
        """Health check endpoint."""
        return {"status": "healthy"}

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.debug,
        log_config=None,  # Use structlog instead
    )
