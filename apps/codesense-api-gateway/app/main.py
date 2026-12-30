# apps/codesense-api-gateway/app/main.py
"""FastAPI application entry point for CodeSense API Gateway."""
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from portfolio_shared.config import settings
from portfolio_shared.database import Base, engine
from portfolio_shared.exceptions import register_exception_handlers
from portfolio_shared.logging import get_logger, setup_logging
from portfolio_shared.metrics import setup_metrics
from portfolio_shared.redis import close_redis
from portfolio_shared.tracing import setup_tracing
from sqlalchemy import text

from app.accounts import models as account_models  # noqa: F401
from app.github.router import router as github_router
from app.review.router import router as review_router

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Application lifespan handler."""
    # Startup
    setup_logging()
    setup_tracing("codesense-api-gateway")
    setup_metrics()

    logger.info("application_starting", environment=settings.environment)

    # Create database tables and apply idempotent column updates on existing Postgres tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        if conn.dialect.name == "postgresql":
            await conn.execute(
                text(
                    "SELECT pg_advisory_xact_lock("
                    "hashtext('codesense_api_gateway_startup_migrations')"
                    ")"
                )
            )
            await conn.execute(
                text("ALTER TABLE accounts ADD COLUMN IF NOT EXISTS installation_id BIGINT")
            )
            await conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_accounts_installation_id "
                    "ON accounts (installation_id)"
                )
            )
            await conn.execute(
                text("ALTER TABLE rulesets ADD COLUMN IF NOT EXISTS installation_id BIGINT")
            )
            await conn.execute(
                text("ALTER TABLE rulesets DROP CONSTRAINT IF EXISTS uq_ruleset_name")
            )
            await conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_rulesets_installation_id "
                    "ON rulesets (installation_id)"
                )
            )
            await conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_ruleset_installation_name "
                    "ON rulesets (installation_id, name)"
                )
            )
            await conn.execute(
                text(
                    "WITH ranked AS ("
                    "SELECT id, FIRST_VALUE(id) OVER ("
                    "PARTITION BY repo_owner, repo_name, pr_number, commit_sha "
                    "ORDER BY completed_at DESC NULLS LAST, updated_at DESC, id DESC"
                    ") AS keep_id FROM reviews"
                    ") "
                    "UPDATE review_comments AS rc "
                    "SET review_id = ranked.keep_id "
                    "FROM ranked "
                    "WHERE rc.review_id = ranked.id AND ranked.id <> ranked.keep_id"
                )
            )
            await conn.execute(
                text(
                    "WITH ranked_comments AS ("
                    "SELECT id, FIRST_VALUE(id) OVER ("
                    "PARTITION BY review_id, file_path, line_number, side, "
                    "comment_type, author, body "
                    "ORDER BY github_comment_id IS NOT NULL DESC, updated_at DESC, id DESC"
                    ") AS keep_id FROM review_comments WHERE parent_id IS NULL"
                    ") "
                    "UPDATE review_comments AS child "
                    "SET parent_id = ranked_comments.keep_id "
                    "FROM ranked_comments "
                    "WHERE child.parent_id = ranked_comments.id "
                    "AND ranked_comments.id <> ranked_comments.keep_id"
                )
            )
            await conn.execute(
                text(
                    "DELETE FROM review_comments rc WHERE rc.id IN ("
                    "SELECT id FROM ("
                    "SELECT id, ROW_NUMBER() OVER ("
                    "PARTITION BY review_id, file_path, line_number, side, "
                    "comment_type, author, body "
                    "ORDER BY github_comment_id IS NOT NULL DESC, updated_at DESC, id DESC"
                    ") AS rn FROM review_comments WHERE parent_id IS NULL"
                    ") dup_comments WHERE dup_comments.rn > 1"
                    ")"
                )
            )
            await conn.execute(
                text(
                    "DELETE FROM reviews WHERE id IN ("
                    "SELECT id FROM ("
                    "SELECT id, ROW_NUMBER() OVER ("
                    "PARTITION BY repo_owner, repo_name, pr_number, commit_sha "
                    "ORDER BY completed_at DESC NULLS LAST, updated_at DESC, id DESC"
                    ") AS rn FROM reviews"
                    ") duplicates WHERE duplicates.rn > 1"
                    ")"
                )
            )
            await conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_repo_pr_commit "
                    "ON reviews (repo_owner, repo_name, pr_number, commit_sha)"
                )
            )
            await conn.execute(
                text(
                    "ALTER TABLE review_comments "
                    "ADD COLUMN IF NOT EXISTS feedback VARCHAR(20)"
                )
            )

    logger.info("application_started")

    yield

    # Shutdown
    logger.info("application_shutting_down")
    await close_redis()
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
    async def health_check() -> dict[str, str]:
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
