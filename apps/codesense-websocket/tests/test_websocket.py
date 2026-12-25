import pytest
import asyncio
import time
import jwt
from websocket_server import WebSocketServer
from portfolio_shared.config import settings


@pytest.mark.asyncio
async def test_websocket_subscribe_and_receive():
    server = WebSocketServer()
    await server.start()
    try:
        import websockets
        import redis.asyncio as redis

        # Create a valid token for review_id 123
        payload = {
            "review_id": "123",
            "installation_id": 1,
            "exp": int(time.time()) + 3600,
        }
        token = jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)

        # Connect client with token
        async with websockets.connect(f"ws://localhost:8001/ws/reviews/123?token={token}") as ws:
            # Publish to Redis channel
            r = redis.Redis()
            await r.publish("review:123", '{"type": "comment_created", "comment": {"file": "test.py", "line": 10}}')
            # Receive message
            msg = await asyncio.wait_for(ws.recv(), timeout=1.0)
            assert "comment_created" in msg
    finally:
        await server.stop()


@pytest.mark.asyncio
async def test_websocket_rejects_unauthenticated_connection():
    """Test that WebSocket connection without valid token is rejected."""
    server = WebSocketServer()
    await server.start()
    try:
        import websockets
        # Try to connect without token - should be rejected
        with pytest.raises(websockets.exceptions.ConnectionClosedError) as exc_info:
            async with websockets.connect("ws://localhost:8001/ws/reviews/123") as ws:
                await ws.recv()
        # Should close with authentication error code (1008)
        assert exc_info.value.code == 1008
        assert "Authentication" in exc_info.value.reason
    finally:
        await server.stop()


@pytest.mark.asyncio
async def test_websocket_accepts_authenticated_connection():
    """Test that WebSocket connection with valid token is accepted."""
    server = WebSocketServer()
    await server.start()
    try:
        import websockets
        import redis.asyncio as redis

        # Create a valid token for review_id 123
        payload = {
            "review_id": "123",
            "installation_id": 1,
            "exp": int(time.time()) + 3600,
        }
        token = jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)

        # Connect with valid token
        async with websockets.connect(f"ws://localhost:8001/ws/reviews/123?token={token}") as ws:
            # Publish to Redis channel
            r = redis.Redis()
            await r.publish("review:123", '{"type": "comment_created", "comment": {"file": "test.py", "line": 10}}')
            # Receive message
            msg = await asyncio.wait_for(ws.recv(), timeout=1.0)
            assert "comment_created" in msg
    finally:
        await server.stop()


@pytest.mark.asyncio
async def test_websocket_rejects_invalid_token():
    """Test that WebSocket connection with invalid token is rejected."""
    server = WebSocketServer()
    await server.start()
    try:
        import websockets
        # Connect with invalid token
        with pytest.raises(websockets.exceptions.ConnectionClosedError) as exc_info:
            async with websockets.connect("ws://localhost:8001/ws/reviews/123?token=invalid_token") as ws:
                await ws.recv()
        assert exc_info.value.code == 1008
        assert "Authentication" in exc_info.value.reason
    finally:
        await server.stop()


@pytest.mark.asyncio
async def test_websocket_rejects_token_for_different_review():
    """Test that token for different review_id is rejected."""
    server = WebSocketServer()
    await server.start()
    try:
        import websockets
        # Create token for review_id 456 but connect to 123
        payload = {
            "review_id": "456",
            "installation_id": 1,
            "exp": int(time.time()) + 3600,
        }
        token = jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)

        with pytest.raises(websockets.exceptions.ConnectionClosedError) as exc_info:
            async with websockets.connect(f"ws://localhost:8001/ws/reviews/123?token={token}") as ws:
                await ws.recv()
        assert exc_info.value.code == 1008
        assert "Authentication" in exc_info.value.reason
    finally:
        await server.stop()