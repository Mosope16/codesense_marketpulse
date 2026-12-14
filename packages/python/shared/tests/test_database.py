# tests/test_database.py
"""Tests for portfolio_shared.database module."""
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, AsyncSession as AsyncSessionType
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import StaticPool

from portfolio_shared.database import Base, engine, get_db, async_session_factory


class TestDatabase:
    """Test database configuration."""

    def test_base_is_declarative_base(self):
        """Test that Base is a DeclarativeBase."""
        assert issubclass(Base, DeclarativeBase)

    def test_engine_exists(self):
        """Test that engine is created."""
        assert engine is not None
        assert engine.url is not None

    def test_async_session_factory_exists(self):
        """Test that async_session_factory is created."""
        assert async_session_factory is not None

    @pytest.mark.asyncio
    async def test_get_db_yields_session(self):
        """Test that get_db yields an AsyncSession."""
        async for session in get_db():
            assert isinstance(session, AsyncSession)
            break

    @pytest.mark.asyncio
    async def test_session_can_execute_query(self):
        """Test that session can execute a simple query using in-memory SQLite."""
        # Create an in-memory SQLite engine for testing
        test_engine = create_async_engine(
            "sqlite+aiosqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        test_session_factory = sessionmaker(
            test_engine, class_=AsyncSessionType, expire_on_commit=False
        )

        async with test_session_factory() as session:
            result = await session.execute(text("SELECT 1"))
            assert result.scalar() == 1

    @pytest.mark.asyncio
    async def test_session_rollback_on_error(self):
        """Test that session rolls back on error using in-memory SQLite."""
        test_engine = create_async_engine(
            "sqlite+aiosqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        test_session_factory = sessionmaker(
            test_engine, class_=AsyncSessionType, expire_on_commit=False
        )

        async with test_session_factory() as session:
            try:
                await session.execute(text("INVALID SQL"))
            except Exception:
                pass
            # Session should still be usable after rollback
            result = await session.execute(text("SELECT 1"))
            assert result.scalar() == 1