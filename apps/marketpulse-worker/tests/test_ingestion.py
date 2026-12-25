import asyncio
import sys
from pathlib import Path

import pytest

API_APP = Path(__file__).resolve().parents[2] / "marketpulse-api-gateway"
sys.path.insert(0, str(API_APP))

from app.market.models import PriceTick
from worker_ingestion.normalizer import normalize_tick


def test_normalize_tick_uses_decimal_values():
    tick = normalize_tick(
        {
            "symbol": "AAPL",
            "timestamp": "2024-01-15T10:00:00Z",
            "last": "190.50",
            "bid": "190.49",
            "ask": "190.51",
            "volume": "1000000",
        },
        provider="test",
    )

    assert isinstance(tick, PriceTick)
    assert tick.symbol == "AAPL"
    assert str(tick.last) == "190.50"
    assert tick.volume == 1000000


@pytest.mark.asyncio
async def test_normalize_tick_defaults_missing_values():
    tick = await asyncio.to_thread(normalize_tick, {
        "symbol": "MSFT",
        "timestamp": "2024-01-15T10:00:00Z",
        "last": "423.50",
    }, "test")

    assert tick.bid == tick.last
    assert tick.ask == tick.last
