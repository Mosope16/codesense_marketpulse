import pytest
from unittest.mock import patch

from app.market.providers import AlphaVantageProvider, TwelveDataProvider


@pytest.mark.asyncio
async def test_twelve_data_normalizes_quote():
    provider = TwelveDataProvider(api_key="test")
    mock_response = {
        "values": [
            {
                "datetime": "2024-01-15 10:00:00",
                "open": "190.00",
                "high": "191.00",
                "low": "189.50",
                "close": "190.50",
                "volume": "1000000",
            }
        ],
        "meta": {"symbol": "AAPL"},
    }

    with patch.object(provider, "_fetch", return_value=mock_response):
        ticks = await provider.fetch_quotes(["AAPL"])

    assert len(ticks) == 1
    assert ticks[0].symbol == "AAPL"
    assert ticks[0].last == pytest.approx(190.50)
    assert ticks[0].volume == 1000000


@pytest.mark.asyncio
async def test_provider_handles_rate_limit():
    provider = TwelveDataProvider(api_key="test")

    with patch.object(provider, "_fetch", side_effect=Exception("Rate limit")):
        ticks = await provider.fetch_quotes(["AAPL"])

    assert ticks == []


@pytest.mark.asyncio
async def test_alpha_vantage_normalizes_quote():
    provider = AlphaVantageProvider(api_key="test")
    mock_response = {
        "Global Quote": {
            "01. symbol": "MSFT",
            "02. open": "420.00",
            "03. high": "425.00",
            "04. low": "418.00",
            "05. price": "423.50",
            "06. volume": "500000",
            "07. latest trading day": "2024-01-15",
        }
    }

    with patch.object(provider, "_fetch", return_value=mock_response):
        ticks = await provider.fetch_quotes(["MSFT"])

    assert len(ticks) == 1
    assert ticks[0].symbol == "MSFT"
    assert ticks[0].last == pytest.approx(423.50)
