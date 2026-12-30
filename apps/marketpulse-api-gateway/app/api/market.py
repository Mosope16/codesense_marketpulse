from datetime import UTC, datetime, timedelta
from decimal import Decimal

import asyncpg
from fastapi import APIRouter, Depends, HTTPException, Query
from portfolio_shared.auth import get_current_user
from portfolio_shared.config import settings
from portfolio_shared.database import get_db
from portfolio_shared.redis import get_redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.timescale import PriceTick

router = APIRouter(prefix="/market", tags=["market"])


@router.get("/quotes")
async def get_market_quotes(
    symbols: str = Query(default=""),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    del user
    symbol_list = [symbol.strip().upper() for symbol in symbols.split(",") if symbol.strip()]
    if not symbol_list:
        symbol_list = settings.market_data_symbols

    redis = get_redis()
    quotes: dict[str, dict] = {}
    try:
        for symbol in symbol_list:
            cached = await redis.hgetall(f"market:quote:{symbol}")
            if cached:
                quotes[symbol] = cached
                continue

            row = (
                await db.execute(
                    select(PriceTick)
                    .where(PriceTick.symbol == symbol)
                    .order_by(PriceTick.ts.desc())
                    .limit(1)
                )
            ).scalar_one_or_none()
            if row:
                quotes[symbol] = {
                    "symbol": symbol,
                    "bid": str(row.bid),
                    "ask": str(row.ask),
                    "last": str(row.last),
                    "volume": str(row.volume),
                    "timestamp": row.ts.isoformat(),
                }
    finally:
        await redis.aclose()

    return quotes


@router.get("/history")
async def get_market_history(
    symbol: str = Query(min_length=1, max_length=32),
    interval: str = Query(default="1d"),
    range: str = Query(default="1y", alias="range"),
    user=Depends(get_current_user),
):
    del user
    interval_minutes = {"1m": 1, "5m": 5, "1h": 60, "1d": 1440}.get(interval)
    range_days = {"1d": 1, "1w": 7, "1m": 30, "3m": 90, "1y": 365}.get(range)
    if interval_minutes is None:
        raise HTTPException(status_code=422, detail="Unsupported interval")
    if range_days is None:
        raise HTTPException(status_code=422, detail="Unsupported range")

    if not settings.timescaledb_url:
        return []

    start = datetime.now(UTC) - timedelta(days=range_days)
    dsn = str(settings.timescaledb_url).replace("postgresql+asyncpg://", "postgresql://", 1)
    connection = await asyncpg.connect(dsn)
    try:
        rows = await connection.fetch(
            """
            SELECT time_bucket($1::interval, ts) AS bucket,
                   first(last, ts) AS open,
                   max(last) AS high,
                   min(last) AS low,
                   last(last, ts) AS close,
                   sum(volume) AS volume
            FROM price_tick
            WHERE symbol = $2 AND ts >= $3
            GROUP BY bucket
            ORDER BY bucket
            """,
            timedelta(minutes=interval_minutes),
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
    finally:
        await connection.close()
