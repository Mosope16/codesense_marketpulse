# src/portfolio_shared/database.py
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool
from portfolio_shared.config import settings


def _normalize_database_url(url: str) -> str:
    parsed = urlparse(url)
    scheme = parsed.scheme
    if scheme in {"postgres", "postgresql"}:
        scheme = "postgresql+asyncpg"
    query = [
        ("ssl" if key == "sslmode" else key, value)
        for key, value in parse_qsl(parsed.query, keep_blank_values=True)
        if key != "channel_binding"
    ]
    return urlunparse(parsed._replace(scheme=scheme, query=urlencode(query)))


def normalize_asyncpg_url(url: str) -> str:
    return _normalize_database_url(url).replace("postgresql+asyncpg://", "postgresql://", 1)


class Base(DeclarativeBase):
    pass


engine = create_async_engine(
    _normalize_database_url(str(settings.database_url)),
    echo=settings.environment == "development",
    poolclass=NullPool if settings.environment == "test" else None,
    pool_pre_ping=True,
    pool_size=20,
    max_overflow=10,
)

async_session_factory = async_sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)


async def get_db() -> AsyncSession:
    async with async_session_factory() as session:
        yield session


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def close_db() -> None:
    await engine.dispose()