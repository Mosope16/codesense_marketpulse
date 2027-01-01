import asyncio
import json
import logging

import asyncpg
from app.market.models import PriceTick
from app.market.providers import (
    AlphaVantageProvider,
    TwelveDataProvider,
    YahooFinanceProvider,
)
from portfolio_shared.config import settings
from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.database import normalize_asyncpg_url
from portfolio_shared.redis import close_redis, get_redis

logger = logging.getLogger(__name__)
celery_app = create_celery_app("marketpulse-worker")


def _provider_chain() -> list[object]:
    providers: list[object] = []
    if settings.twelve_data_api_key:
        providers.append(TwelveDataProvider(settings.twelve_data_api_key))
    if settings.alpha_vantage_api_key:
        providers.append(AlphaVantageProvider(settings.alpha_vantage_api_key))
    if settings.yahoo_finance_enabled:
        providers.append(YahooFinanceProvider())
    return providers


async def ingest_market_data_async(symbols: list[str] | None = None) -> list[PriceTick]:
    target_symbols = symbols or settings.market_data_symbols
    ticks: list[PriceTick] = []

    for provider in _provider_chain():
        fetched = await provider.fetch_quotes(target_symbols)  # type: ignore[attr-defined]
        ticks.extend(fetched)

    if ticks:
        await batch_insert_ticks(ticks)
        await publish_ticks(ticks)

    return ticks


@celery_app.task(bind=True, max_retries=5, default_retry_delay=30)
def ingest_market_data(self, symbols: list[str] | None = None) -> int:
    try:
        ticks = asyncio.run(ingest_market_data_async(symbols))
        return len(ticks)
    except Exception as exc:
        logger.exception("Market data ingestion failed")
        if self.request.retries >= self.max_retries:
            raise
        raise self.retry(exc=exc) from exc


async def publish_ticks(ticks: list[PriceTick]) -> None:
    redis = get_redis()
    try:
        for tick in ticks:
            payload = {
                "type": "quote",
                "symbol": tick.symbol,
                "timestamp": tick.timestamp.isoformat(),
                "bid": str(tick.bid),
                "ask": str(tick.ask),
                "last": str(tick.last),
                "volume": tick.volume,
            }
            encoded = json.dumps(payload)
            await redis.xadd("market:ticks", {"tick": encoded})
            await redis.publish(f"market:quotes:{tick.symbol}", encoded)
    finally:
        await close_redis()


async def batch_insert_ticks(ticks: list[PriceTick]) -> None:
    if not settings.timescaledb_url:
        return

    dsn = normalize_asyncpg_url(str(settings.timescaledb_url))
    connection = await asyncpg.connect(dsn)
    try:
        await connection.execute(
            """
            CREATE TABLE IF NOT EXISTS price_tick (
                symbol TEXT NOT NULL,
                ts TIMESTAMPTZ NOT NULL,
                bid NUMERIC NOT NULL,
                ask NUMERIC NOT NULL,
                last NUMERIC NOT NULL,
                volume BIGINT NOT NULL,
                PRIMARY KEY (symbol, ts)
            )
            """
        )
        await connection.executemany(
            """
            INSERT INTO price_tick (symbol, ts, bid, ask, last, volume)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (symbol, ts) DO UPDATE SET
                bid = EXCLUDED.bid,
                ask = EXCLUDED.ask,
                last = EXCLUDED.last,
                volume = EXCLUDED.volume
            """,
            [
                (
                    tick.symbol,
                    tick.timestamp,
                    tick.bid,
                    tick.ask,
                    tick.last,
                    tick.volume,
                )
                for tick in ticks
            ],
        )
    finally:
        await connection.close()
