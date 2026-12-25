from decimal import Decimal
from unittest.mock import patch

import pytest

from worker_insights.detectors import (
    detect_price_anomaly,
    detect_volume_anomaly,
)
from worker_insights.llm import generate_insight


@pytest.mark.asyncio
async def test_generate_news_synthesis_insight():
    mock_response = {
        "type": "news_synthesis",
        "title": "AAPL Supply Chain Watch",
        "summary": "3 articles on AAPL supply chain → neutral, watch Sep event",
        "evidence": [{"url": "https://example.com/1", "title": "Article 1"}],
        "confidence": 0.85,
        "actionable": True,
    }
    with patch("worker_insights.llm.completion", return_value=mock_response):
        insight = await generate_insight(
            "news_synthesis",
            {"symbol": "AAPL", "articles": []},
            {},
        )

    assert insight.type == "news_synthesis"
    assert insight.confidence == 0.85
    assert len(insight.evidence) == 1
    assert insight.evidence[0].url == "https://example.com/1"


def test_detect_volume_anomaly():
    result = detect_volume_anomaly(
        current_volume=3_000_000,
        avg_volume=1_000_000,
        threshold=2.5,
    )
    assert result.is_anomaly is True
    assert result.ratio == 3.0


def test_detect_price_anomaly():
    result = detect_price_anomaly(
        current=Decimal("130"),
        sma=Decimal("100"),
        std=Decimal("10"),
        threshold=Decimal("2.5"),
    )
    assert result.is_anomaly is True
    assert result.ratio == 3.0
