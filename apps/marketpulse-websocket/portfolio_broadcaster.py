import json

import redis.asyncio as redis

from portfolio_shared.config import settings


class PortfolioBroadcaster:
    async def _publish(self, channel: str, payload: dict) -> None:
        redis_client = redis.Redis.from_url(
            str(settings.redis_url),
            decode_responses=True,
        )
        try:
            await redis_client.publish(channel, json.dumps(payload, default=str))
        finally:
            await redis_client.aclose()

    async def broadcast_quote(self, symbol: str, data: dict) -> None:
        payload = {"type": "quote", "symbol": symbol, **data}
        await self._publish(f"market:quotes:{symbol}", payload)

    async def broadcast_portfolio_delta(self, user_id: str, data: dict) -> None:
        payload = {"type": "portfolio_delta", **data}
        await self._publish(f"portfolio:delta:{user_id}", payload)

    async def broadcast_insight(self, user_id: str, data: dict) -> None:
        payload = {"type": "insight", **data}
        await self._publish(f"insights:{user_id}", payload)

    async def broadcast_alert(self, user_id: str, data: dict) -> None:
        payload = {"type": "alert", **data}
        await self._publish(f"alerts:{user_id}", payload)
