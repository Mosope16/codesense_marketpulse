import pytest
import asyncio
from websocket_server import WebSocketServer


@pytest.mark.asyncio
async def test_websocket_subscribe_and_receive():
    server = WebSocketServer()
    await server.start()
    try:
        # Connect client
        import websockets
        async with websockets.connect("ws://localhost:8001/ws/reviews/123") as ws:
            # Publish to Redis channel
            import redis.asyncio as redis
            r = redis.Redis()
            await r.publish("review:123", '{"type": "comment_created", "comment": {"file": "test.py", "line": 10}}')
            # Receive message
            msg = await asyncio.wait_for(ws.recv(), timeout=1.0)
            assert "comment_created" in msg
    finally:
        await server.stop()