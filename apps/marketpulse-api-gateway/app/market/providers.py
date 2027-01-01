import logging
from abc import ABC, abstractmethod
from datetime import UTC, datetime
from decimal import Decimal
from typing import Callable

import httpx

from app.market.models import PriceTick

logger = logging.getLogger(__name__)


class BaseProvider(ABC):
    @abstractmethod
    async def fetch_quotes(self, symbols: list[str]) -> list[PriceTick]:
        raise NotImplementedError

    async def subscribe_websocket(
        self, symbols: list[str], callback: Callable[[PriceTick], None]
    ) -> None:
        del symbols, callback
        raise NotImplementedError("Streaming subscription is not supported by this provider")

    async def handle_rate_limit(self) -> None:
        return None


class TwelveDataProvider(BaseProvider):
    def __init__(self, api_key: str):
        self.api_key = api_key

    async def _fetch(
        self, url: str, params: dict[str, str], client: httpx.AsyncClient | None = None
    ) -> dict:
        if client is not None:
            response = await client.get(url, params=params)
            response.raise_for_status()
            return response.json()
        async with httpx.AsyncClient(timeout=10) as local_client:
            response = await local_client.get(url, params=params)
            response.raise_for_status()
            return response.json()

    async def fetch_quotes(self, symbols: list[str]) -> list[PriceTick]:
        ticks: list[PriceTick] = []
        async with httpx.AsyncClient(timeout=10) as client:
            for symbol in symbols:
                try:
                    data = await self._fetch(
                        "https://api.twelvedata.com/time_series",
                        {"symbol": symbol, "interval": "1min", "outputsize": "1", "apikey": self.api_key},
                        client=client,
                    )
                    values = data.get("values", [])
                    if not values:
                        continue
                    value = values[0]
                    timestamp = datetime.fromisoformat(str(value["datetime"]))
                    close = Decimal(str(value["close"]))
                    ticks.append(
                        PriceTick(
                            symbol=str(data.get("meta", {}).get("symbol", symbol)),
                            timestamp=timestamp,
                            bid=Decimal(str(value.get("low", close))),
                            ask=Decimal(str(value.get("high", close))),
                            last=close,
                            volume=int(value.get("volume", 0) or 0),
                        )
                    )
                except Exception as exc:
                    logger.warning("TwelveDataProvider failed for %s: %s", symbol, exc)
                    await self.handle_rate_limit()
        return ticks


class AlphaVantageProvider(BaseProvider):
    def __init__(self, api_key: str):
        self.api_key = api_key

    async def _fetch(
        self, url: str, params: dict[str, str], client: httpx.AsyncClient | None = None
    ) -> dict:
        if client is not None:
            response = await client.get(url, params=params)
            response.raise_for_status()
            return response.json()
        async with httpx.AsyncClient(timeout=10) as local_client:
            response = await local_client.get(url, params=params)
            response.raise_for_status()
            return response.json()

    async def fetch_quotes(self, symbols: list[str]) -> list[PriceTick]:
        ticks: list[PriceTick] = []
        async with httpx.AsyncClient(timeout=10) as client:
            for symbol in symbols:
                try:
                    data = await self._fetch(
                        "https://www.alphavantage.co/query",
                        {"function": "GLOBAL_QUOTE", "symbol": symbol, "apikey": self.api_key},
                        client=client,
                    )
                    quote = data.get("Global Quote", {})
                    if not quote:
                        continue
                    date = str(quote.get("07. latest trading day", datetime.now(UTC).date()))
                    timestamp = datetime.fromisoformat(date)
                    ticks.append(
                        PriceTick(
                            symbol=str(quote.get("01. symbol", symbol)),
                            timestamp=timestamp,
                            bid=Decimal(str(quote.get("04. low", quote["05. price"]))),
                            ask=Decimal(str(quote.get("03. high", quote["05. price"]))),
                            last=Decimal(str(quote["05. price"])),
                            volume=int(quote.get("06. volume", 0) or 0),
                        )
                    )
                except Exception as exc:
                    logger.warning("AlphaVantageProvider failed for %s: %s", symbol, exc)
                    await self.handle_rate_limit()
        return ticks


class YahooFinanceProvider(BaseProvider):
    async def _fetch(
        self, url: str, params: dict[str, str], client: httpx.AsyncClient | None = None
    ) -> dict:
        if client is not None:
            response = await client.get(url, params=params)
            response.raise_for_status()
            return response.json()
        async with httpx.AsyncClient(
            timeout=10,
            headers={"User-Agent": "Mozilla/5.0"},
        ) as local_client:
            response = await local_client.get(url, params=params)
            response.raise_for_status()
            return response.json()

    async def fetch_quotes(self, symbols: list[str]) -> list[PriceTick]:
        ticks: list[PriceTick] = []
        async with httpx.AsyncClient(timeout=10, headers={"User-Agent": "Mozilla/5.0"}) as client:
            for symbol in symbols:
                try:
                    data = await self._fetch(
                        f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}",
                        {"interval": "1m", "range": "1d"},
                        client=client,
                    )
                    result = data["chart"]["result"][0]
                    meta = result["meta"]
                    timestamps = result.get("timestamp", [])
                    quote = result.get("indicators", {}).get("quote", [{}])[0]
                    if not timestamps:
                        continue
                    index = len(timestamps) - 1
                    last = Decimal(str(meta.get("regularMarketPrice", 0)))
                    ticks.append(
                        PriceTick(
                            symbol=str(meta.get("symbol", symbol)),
                            timestamp=datetime.fromtimestamp(timestamps[index], tz=UTC),
                            bid=Decimal(str(meta.get("bid", last))),
                            ask=Decimal(str(meta.get("ask", last))),
                            last=last,
                            volume=int((quote.get("volume") or [0])[index] or 0),
                        )
                    )
                except Exception as exc:
                    logger.warning("YahooFinanceProvider failed for %s: %s", symbol, exc)
                    await self.handle_rate_limit()
        return ticks
