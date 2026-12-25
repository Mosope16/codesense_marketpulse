import asyncio
import json
import time

import jwt
import pytest
import redis.asyncio as redis
import websockets

from portfolio_broadcaster import PortfolioBroadcaster
from portfolio_shared.config import settings
from websocket_server import WebSocketServer


@pytest.mark.asyncio
async def test_broadcaster_publishes_types():
    broadcaster = PortfolioBroadcaster()
    publisher = redis.Redis()

    await broadcaster.broadcast_quote("AAPL", {"bid": 192.10, "ask": 192.12})
    await broadcaster.broadcast_portfolio_delta("test", {"pnl": 1240.50})
    await broadcaster.broadcast_insight("test", {"title": "AAPL anomaly"})
    await broadcaster.broadcast_alert("test", {"rule": "price-up"})

    await publisher.aclose()


@pytest.mark.asyncio
async def test_websocket_receives_quote_updates():
    server = WebSocketServer()
    await server.start()
    try:
        async with websockets.connect("ws://localhost:8002/ws/portfolio?token=test") as ws:
            await asyncio.sleep(0.1)
            publisher = redis.Redis()
            await publisher.publish(
                "market:quotes:AAPL",
                json.dumps({"type": "quote", "symbol": "AAPL", "bid": 192.10, "ask": 192.12}),
            )
            message = await asyncio.wait_for(ws.recv(), timeout=2.0)
            data = json.loads(message)
            assert data["type"] == "quote"
            assert data["symbol"] == "AAPL"
            await publisher.aclose()
    finally:
        await server.stop()


@pytest.mark.asyncio
async def test_websocket_receives_portfolio_delta():
    server = WebSocketServer()
    await server.start()
    try:
        token = jwt.encode(
            {"sub": "test", "exp": int(time.time()) + 3600},
            settings.jwt_secret_key,
            algorithm=settings.jwt_algorithm,
        )
        async with websockets.connect(f"ws://localhost:8002/ws/portfolio?token={token}") as ws:
            await asyncio.sleep(0.1)
            broadcaster = PortfolioBroadcaster()
            await broadcaster.broadcast_portfolio_delta("test", {"pnl": 1240.50, "positions": []})
            message = await asyncio.wait_for(ws.recv(), timeout=2.0)
            data = json.loads(message)
            assert data["type"] == "portfolio_delta"
            assert data["pnl"] == 1240.50
    finally:
        await server.stop()


@pytest.mark.asyncio
async def test_websocket_rejects_missing_token():
    server = WebSocketServer()
    await server.start()
    try:
        with pytest.raises(websockets.exceptions.ConnectionClosedError) as exc_info:
            async with websockets.connect("ws://localhost:8002/ws/portfolio") as ws:
                await ws.recv()
        assert exc_info.value.code == 1008
    finally:
        await server.stop()
