from datetime import UTC, datetime, timedelta

import asyncpg
from fastapi import APIRouter, Depends, HTTPException, Query
from portfolio_shared.config import settings
from portfolio_shared.database import get_db, normalize_asyncpg_url
from portfolio_shared.redis import get_redis
from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.market.providers import YahooFinanceProvider
from app.models.timescale import PriceTick

router = APIRouter(prefix="/market", tags=["market"])

_history_pool: asyncpg.Pool | None = None
_history_pool_dsn: str | None = None


async def _get_history_pool(dsn: str) -> asyncpg.Pool:
    global _history_pool, _history_pool_dsn
    if _history_pool is None or _history_pool_dsn != dsn:
        _history_pool = await asyncpg.create_pool(dsn, min_size=1, max_size=5)
        _history_pool_dsn = dsn
    return _history_pool


@router.get("/quotes")
async def get_market_quotes(
    symbols: str = Query(default=""),
    db: AsyncSession = Depends(get_db),
):
    symbol_list = [symbol.strip().upper() for symbol in symbols.split(",") if symbol.strip()]
    if not symbol_list:
        symbol_list = settings.market_data_symbols

    redis = get_redis()
    quotes: dict[str, dict] = {}
    missing_symbols: list[str] = []
    try:
        pipe = redis.pipeline()
        for symbol in symbol_list:
            pipe.hgetall(f"market:quote:{symbol}")
        cached_results = await pipe.execute()
        for symbol, cached in zip(symbol_list, cached_results, strict=False):
            if cached:
                quotes[symbol] = cached
            else:
                missing_symbols.append(symbol)
    finally:
        await redis.aclose()

    if missing_symbols:
        latest_ts = (
            select(PriceTick.symbol, func.max(PriceTick.ts).label("max_ts"))
            .where(PriceTick.symbol.in_(missing_symbols))
            .group_by(PriceTick.symbol)
            .subquery()
        )
        rows = (
            await db.execute(
                select(PriceTick).join(
                    latest_ts,
                    and_(
                        PriceTick.symbol == latest_ts.c.symbol,
                        PriceTick.ts == latest_ts.c.max_ts,
                    ),
                )
            )
        ).scalars().all()
        for row in rows:
            quotes[row.symbol] = {
                "symbol": row.symbol,
                "bid": str(row.bid),
                "ask": str(row.ask),
                "last": str(row.last),
                "volume": str(row.volume),
                "timestamp": row.ts.isoformat(),
            }

        still_missing = [symbol for symbol in missing_symbols if symbol not in quotes]
        if still_missing and settings.yahoo_finance_enabled:
            ticks = await YahooFinanceProvider().fetch_quotes(still_missing)
            for tick in ticks:
                quotes[tick.symbol] = {
                    "symbol": tick.symbol,
                    "bid": str(tick.bid),
                    "ask": str(tick.ask),
                    "last": str(tick.last),
                    "volume": str(tick.volume),
                    "timestamp": tick.timestamp.isoformat(),
                }

    return quotes


@router.get("/history")
async def get_market_history(
    symbol: str = Query(min_length=1, max_length=32),
    interval: str = Query(default="1d"),
    range: str = Query(default="1y", alias="range"),
):
    interval_minutes = {"1m": 1, "5m": 5, "1h": 60, "1d": 1440}.get(interval)
    range_days = {"1d": 1, "1w": 7, "1m": 30, "3m": 90, "1y": 365}.get(range)
    if interval_minutes is None:
        raise HTTPException(status_code=422, detail="Unsupported interval")
    if range_days is None:
        raise HTTPException(status_code=422, detail="Unsupported range")

    if not settings.timescaledb_url:
        return []

    start = datetime.now(UTC) - timedelta(days=range_days)
    dsn = normalize_asyncpg_url(str(settings.timescaledb_url))
    bucket_seconds = interval_minutes * 60
    pool = await _get_history_pool(dsn)
    async with pool.acquire() as connection:
        rows = await connection.fetch(
            """
            WITH bucketed AS (
                SELECT to_timestamp(floor(extract(epoch FROM ts) / $1) * $1) AS bucket,
                       ts,
                       last,
                       volume
                FROM price_tick
                WHERE symbol = $2 AND ts >= $3
            )
            SELECT bucket,
                   (array_agg(last ORDER BY ts ASC))[1] AS open,
                   max(last) AS high,
                   min(last) AS low,
                   (array_agg(last ORDER BY ts DESC))[1] AS close,
                   sum(volume) AS volume
            FROM bucketed
            GROUP BY bucket
            ORDER BY bucket
            """,
            bucket_seconds,
            symbol.upper(),
            start,
        )
        return [
            {
                "timestamp": row["bucket"].isoformat(),
                "open": str(row["open"]),
                "high": str(row["high"]),
                "low": str(row["low"]),
                "close": str(row["close"]),
                "volume": row["volume"] or 0,
            }
            for row in rows
        ]
