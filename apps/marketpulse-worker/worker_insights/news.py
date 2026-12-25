from datetime import UTC, datetime

import asyncpg
import httpx

from portfolio_shared.config import settings


async def fetch_and_store(symbols: list[str]) -> list[dict]:
    articles: list[dict] = []

    if settings.news_api_key:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get(
                "https://newsapi.org/v2/everything",
                params={
                    "q": " OR ".join(symbols),
                    "language": "en",
                    "sortBy": "publishedAt",
                    "pageSize": 100,
                    "apiKey": settings.news_api_key,
                },
            )
            if response.is_success:
                for item in response.json().get("articles", []):
                    url = item.get("url")
                    if url:
                        articles.append(
                            {
                                "source": str((item.get("source") or {}).get("name", "NewsAPI")),
                                "url": url,
                                "title": str(item.get("title", "")),
                                "summary": item.get("description") or item.get("content"),
                                "symbols": symbols,
                                "sentiment": None,
                                "ts": item.get("publishedAt")
                                or datetime.now(UTC).isoformat(),
                            }
                        )

    if settings.alpha_vantage_api_key:
        async with httpx.AsyncClient(timeout=15) as client:
            for symbol in symbols:
                response = await client.get(
                    "https://www.alphavantage.co/query",
                    params={
                        "function": "NEWS_SENTIMENT",
                        "tickers": symbol,
                        "apikey": settings.alpha_vantage_api_key,
                        "limit": 50,
                    },
                )
                if not response.is_success:
                    continue
                for item in response.json().get("feed", []):
                    url = item.get("url")
                    if url:
                        articles.append(
                            {
                                "source": str(item.get("source", "Alpha Vantage")),
                                "url": url,
                                "title": str(item.get("title", "")),
                                "summary": item.get("summary"),
                                "symbols": [symbol],
                                "sentiment": float(item.get("overall_sentiment_score") or 0),
                                "ts": item.get("time_published")
                                or datetime.now(UTC).isoformat(),
                            }
                        )

    unique = {article["url"]: article for article in articles}
    stored = list(unique.values())

    if stored and settings.timescaledb_url:
        connection = await asyncpg.connect(str(settings.timescaledb_url))
        try:
            await connection.executemany(
                """
                INSERT INTO news_articles
                    (id, source, url, title, summary, symbols, sentiment, ts)
                VALUES (gen_random_uuid(), $1, $2, $3, $4, $5::jsonb, $6, $7)
                ON CONFLICT (url) DO NOTHING
                """,
                [
                    (
                        article["source"],
                        article["url"],
                        article["title"],
                        article["summary"],
                        __import__("json").dumps(article["symbols"]),
                        article["sentiment"],
                        article["ts"],
                    )
                    for article in stored
                ],
            )
        finally:
            await connection.close()

    return stored
