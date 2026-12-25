import asyncio
import json
import logging
from decimal import Decimal

from portfolio_shared.celery_app import create_celery_app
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


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def detect_anomalies(self, symbols: list[str]):
    del symbols
    try:
        volume_anomaly = detect_volume_anomaly(3_000_000, 1_000_000, 2.5)
        return {
            "volume_anomaly": {
                "is_anomaly": volume_anomaly.is_anomaly,
                "ratio": volume_anomaly.ratio,
            },
            "price_anomaly": detect_price_anomaly(
                current=Decimal("100"),
                sma=Decimal("100"),
                std=Decimal("1"),
            ).detail,
        }
    except Exception as exc:
        logger.exception("Anomaly detection failed")
        raise self.retry(exc=exc) from exc
