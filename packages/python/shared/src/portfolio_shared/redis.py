# src/portfolio_shared/redis.py
from redis.asyncio import ConnectionPool, Redis
from portfolio_shared.config import settings


_redis_pool: ConnectionPool | None = None


def get_redis_pool() -> ConnectionPool:
    global _redis_pool
    if _redis_pool is None:
        _redis_pool = ConnectionPool.from_url(
            str(settings.redis_url),
            max_connections=settings.redis_max_connections,
            decode_responses=True,
        )
    return _redis_pool


def get_redis() -> Redis:
    return Redis(connection_pool=get_redis_pool())


async def close_redis() -> None:
    global _redis_pool
    if _redis_pool is not None:
        await _redis_pool.disconnect()
        _redis_pool = None