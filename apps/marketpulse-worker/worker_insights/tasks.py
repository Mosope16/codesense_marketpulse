import asyncio
import json
import logging
from decimal import Decimal
from statistics import mean, pstdev

import asyncpg
from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.config import settings
from portfolio_shared.database import normalize_asyncpg_url
from portfolio_shared.redis import get_redis

from worker_insights.detectors import detect_price_anomaly, detect_volume_anomaly
from worker_insights.llm import generate_insight
from worker_insights.news import fetch_and_store

logger = logging.getLogger(__name__)
celery_app = create_celery_app("marketpulse-insights")


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def ingest_news(self, symbols: list[str]):
    try:
        return asyncio.run(fetch_and_store(symbols))
    except Exception as exc:
        logger.exception("News ingestion failed")
        raise self.retry(exc=exc) from exc


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def generate_insights(self, user_id: str, context: dict | None = None):
    try:
        context = context or {}
        insight = asyncio.run(
            generate_insight(
                context.get("type", "news_synthesis"),
                context,
                context.get("portfolio", {}),
            )
        )

        async def publish() -> None:
            redis = get_redis()
            try:
                payload = {
                    "type": "insight",
                    "insight_type": insight.type,
                    "title": insight.title,
                    "summary": insight.summary,
                    "evidence": [
                        {"url": item.url, "title": item.title}
                        for item in insight.evidence
                    ],
                    "confidence": insight.confidence,
                    "actionable": insight.actionable,
                }
                await redis.publish(f"insights:{user_id}", json.dumps(payload))
            finally:
                await redis.aclose()

        asyncio.run(publish())
        return {
            "type": insight.type,
            "title": insight.title,
            "summary": insight.summary,
            "confidence": insight.confidence,
        }
    except Exception as exc:
        logger.exception("Insight generation failed")
        raise self.retry(exc=exc) from exc


async def _detect_anomalies_for_symbols(symbols: list[str]) -> list[dict]:
    if not settings.timescaledb_url or not symbols:
        return []

    dsn = normalize_asyncpg_url(str(settings.timescaledb_url))
    connection = await asyncpg.connect(dsn)
    results: list[dict] = []
    try:
        for symbol in symbols:
            rows = await connection.fetch(
                """
                SELECT last, volume
                FROM price_tick
                WHERE symbol = $1
                ORDER BY ts DESC
                LIMIT 21
                """,
                symbol.upper(),
            )
            if len(rows) < 2:
                continue
            current_price = Decimal(str(rows[0]["last"]))
            current_volume = int(rows[0]["volume"] or 0)
            hist_prices = [float(r["last"]) for r in rows[1:]]
            hist_volumes = [int(r["volume"] or 0) for r in rows[1:]]
            avg_volume = int(mean(hist_volumes)) if hist_volumes else 0
            sma = Decimal(str(mean(hist_prices)))
            std = Decimal(str(pstdev(hist_prices))) if len(hist_prices) > 1 else Decimal("0")

            volume_res = detect_volume_anomaly(current_volume, avg_volume, 2.5)
            price_res = detect_price_anomaly(current_price, sma, std)
            results.append(
                {
                    "symbol": symbol.upper(),
                    "volume_anomaly": {
                        "is_anomaly": volume_res.is_anomaly,
                        "ratio": volume_res.ratio,
                        "detail": volume_res.detail,
                    },
                    "price_anomaly": {
                        "is_anomaly": price_res.is_anomaly,
                        "ratio": price_res.ratio,
                        "detail": price_res.detail,
                    },
                }
            )
    finally:
        await connection.close()
    return results


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def detect_anomalies(self, symbols: list[str]):
    try:
        return asyncio.run(_detect_anomalies_for_symbols(symbols))
    except Exception as exc:
        logger.exception("Anomaly detection failed")
        raise self.retry(exc=exc) from exc
