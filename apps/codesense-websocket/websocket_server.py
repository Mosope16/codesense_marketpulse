import asyncio
import websockets
from websockets.datastructures import Headers
from websockets.http11 import Request, Response
from websockets.exceptions import ConnectionClosedError
import redis.asyncio as redis
import jwt
from urllib.parse import parse_qs, urlparse
from portfolio_shared.config import settings


class WebSocketServer:
    def __init__(self):
        self.redis_pool = None
        self.server = None
        self.connections = {}

    async def start(self):
        self.redis_pool = redis.ConnectionPool.from_url(
            str(settings.redis_url),
            max_connections=50,
            decode_responses=True,
        )
        self.server = await websockets.serve(
            self.handle_connection,
            "0.0.0.0",
            8001,
            process_request=self._process_request,
        )

    async def _process_request(self, _connection, request: Request) -> Response | None:
        if request.path == "/health":
            return Response(
                200,
                "OK",
                Headers([("Content-Type", "application/json")]),
                b'{"status": "healthy"}\n',
            )
        return None

    async def stop(self):
        if self.server:
            self.server.close()
            await self.server.wait_closed()
        if self.redis_pool:
            await self.redis_pool.disconnect()

    async def _authenticate(self, websocket) -> tuple[str, str] | None:
        """Authenticate WebSocket connection. Returns (review_id, installation_id) or None if auth fails."""
        # Parse query parameters for token (websocket.request.path includes query string)
        parsed = urlparse(websocket.request.path)
        query_params = parse_qs(parsed.query)
        token = query_params.get("token", [None])[0]

        if not token:
            await websocket.close(1008, "Authentication required: missing token")
            return None

        # Extract review_id from path: /ws/reviews/{review_id} (use parsed.path to exclude query string)
        parts = parsed.path.strip("/").split("/")
        if len(parts) != 3 or parts[0] != "ws" or parts[1] != "reviews":
            await websocket.close(1008, "Authentication failed: invalid path")
            return None
        path_review_id = parts[2]

        # Validate JWT token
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

        # Verify review_id matches
        token_review_id = str(payload.get("review_id", ""))
        if token_review_id != path_review_id:
            await websocket.close(1008, "Authentication failed: token review_id mismatch")
            return None

        installation_id = str(payload.get("installation_id", ""))
        if not installation_id:
            await websocket.close(1008, "Authentication failed: missing installation_id")
            return None

        return path_review_id, installation_id

    async def handle_connection(self, websocket):
        # Handle health check
        if websocket.request.path == "/health":
            await websocket.send('{"status": "healthy"}')
            await websocket.close()
            return

        # Authenticate connection
        auth_result = await self._authenticate(websocket)
        if auth_result is None:
            return

        review_id, installation_id = auth_result

        # Create Redis pubsub subscription
        redis_client = redis.Redis(connection_pool=self.redis_pool)
        pubsub = redis_client.pubsub()
        channel = f"review:{review_id}"
        await pubsub.subscribe(channel)

        # Track connection
        self.connections[review_id] = self.connections.get(review_id, set())
        self.connections[review_id].add(websocket)

        try:
            # If client provided last-event-id, we could replay missed messages
            # For now, just listen for new messages
            async for message in pubsub.listen():
                if message["type"] == "message":
                    try:
                        await websocket.send(message["data"])
                    except websockets.exceptions.ConnectionClosed:
                        break
        finally:
            await pubsub.unsubscribe(channel)
            await pubsub.close()
            await redis_client.close()
            self.connections[review_id].discard(websocket)
            if not self.connections[review_id]:
                del self.connections[review_id]


async def main():
    server = WebSocketServer()
    await server.start()
    print("WebSocket server running on ws://0.0.0.0:8001")
    try:
        await asyncio.Future()  # Run forever
    except asyncio.CancelledError:
        await server.stop()


if __name__ == "__main__":
    asyncio.run(main())