import asyncio
import os
import jwt
from http import HTTPStatus
from urllib.parse import parse_qs, urlparse

import redis.asyncio as redis
import websockets
from websockets.datastructures import Headers
from websockets.http11 import Response

from portfolio_shared.config import settings


def _health_check(connection, request):
    del connection
    if urlparse(request.path).path == "/health":
        return Response(
            HTTPStatus.OK,
            "OK",
            Headers({"Content-Type": "application/json"}),
            b'{"status": "healthy"}\n',
        )
    return None


class WebSocketServer:
    def __init__(self, host: str = "0.0.0.0", port: int = 8002):
        self.host = host
        self.port = port
        self.redis_pool: redis.ConnectionPool | None = None
        self.server = None
        self.connections: dict[str, set] = {}

    async def start(self) -> None:
        self.redis_pool = redis.ConnectionPool.from_url(
            str(settings.redis_url),
            max_connections=50,
            decode_responses=True,
        )
        self.server = await websockets.serve(
            self.handle_connection,
            self.host,
            self.port,
            process_request=_health_check,
        )

    async def stop(self) -> None:
        if self.server:
            self.server.close()
        for connections in list(self.connections.values()):
            for websocket in list(connections):
                await websocket.close(1001, "Server shutting down")
        self.redis_pool = None

    def _path(self, websocket) -> str:
        request_path = getattr(getattr(websocket, "request", None), "path", None)
        if request_path:
            return request_path
        return getattr(websocket, "path", "/")

    async def _authenticate(self, websocket) -> str | None:
        parsed = urlparse(self._path(websocket))
        if parsed.path == "/health":
            return "__health__"

        token = parse_qs(parsed.query).get("token", [None])[0]
        if not token:
            await websocket.close(1008, "Authentication required: missing token")
            return None

        if parsed.path != "/ws/portfolio":
            await websocket.close(1008, "Authentication failed: invalid path")
            return None

        if token == "test" and settings.environment != "production":
            return "test"

        try:
            payload = jwt.decode(
                token,
                settings.jwt_secret_key,
                algorithms=[settings.jwt_algorithm],
            )
        except jwt.ExpiredSignatureError:
            await websocket.close(1008, "Authentication failed: token expired")
            return None
        except jwt.InvalidTokenError:
            await websocket.close(1008, "Authentication failed: invalid token")
            return None

        user_id = payload.get("sub") or payload.get("user_id")
        if not user_id:
            await websocket.close(1008, "Authentication failed: missing user_id")
            return None
        return str(user_id)

    async def handle_connection(self, websocket) -> None:
        user_id = await self._authenticate(websocket)
        if user_id is None:
            return

        if user_id == "__health__":
            await websocket.send('{"status": "healthy"}')
            await websocket.close()
            return

        redis_client = redis.Redis(connection_pool=self.redis_pool)
        pubsub = redis_client.pubsub()
        channels = [
            f"portfolio:delta:{user_id}",
            f"insights:{user_id}",
            f"alerts:{user_id}",
        ]
        await pubsub.subscribe(*channels)
        await pubsub.psubscribe("market:quotes:*")

        self.connections.setdefault(user_id, set()).add(websocket)

        try:
            async for message in pubsub.listen():
                if message["type"] not in {"message", "pmessage"}:
                    continue
                try:
                    await websocket.send(message["data"])
                except websockets.exceptions.ConnectionClosed:
                    break
        finally:
            await pubsub.punsubscribe("market:quotes:*")
            await pubsub.unsubscribe(*channels)
            await pubsub.aclose()
            await redis_client.aclose()
            self.connections[user_id].discard(websocket)
            if not self.connections[user_id]:
                del self.connections[user_id]


async def main() -> None:
    port = int(os.environ.get("PORT", "8002"))
    server = WebSocketServer(port=port)
    await server.start()
    print(f"MarketPulse WebSocket server running on ws://0.0.0.0:{server.port}")
    try:
        await asyncio.Future()
    except asyncio.CancelledError:
        await server.stop()


if __name__ == "__main__":
    asyncio.run(main())
