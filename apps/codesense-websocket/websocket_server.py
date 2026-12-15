import asyncio
import websockets
import redis.asyncio as redis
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
        )

    async def stop(self):
        if self.server:
            self.server.close()
            await self.server.wait_closed()
        if self.redis_pool:
            await self.redis_pool.disconnect()

    async def handle_connection(self, websocket):
        # Extract review_id from path: /ws/reviews/{review_id}
        path = websocket.request.path
        parts = path.strip("/").split("/")
        if len(parts) != 3 or parts[0] != "ws" or parts[1] != "reviews":
            await websocket.close(1008, "Invalid path")
            return

        review_id = parts[2]
        last_event_id = websocket.request.headers.get("last-event-id")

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