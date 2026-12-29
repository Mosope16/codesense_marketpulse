# apps/codesense-worker/worker_review/cache.py
import hashlib
import json
from dataclasses import asdict

import redis.asyncio as redis

from worker_review.llm import ReviewComment


def compute_diff_hash(diff: str, ruleset_version: str, model: str) -> str:
    """Compute a cache key from diff content, ruleset version, and model."""
    content = f"{diff}|{ruleset_version}|{model}"
    return hashlib.sha256(content.encode()).hexdigest()[:32]


async def get_cached_review(
    redis_pool: redis.ConnectionPool,
    diff_hash: str,
    ruleset_version: str,
    model: str,
) -> list[ReviewComment] | None:
    """Get cached review from Redis."""
    key = f"review:{diff_hash}:{ruleset_version}:{model}"
    r = redis.Redis(connection_pool=redis_pool)
    try:
        data = await r.get(key)
        if data:
            comments_data = json.loads(data)
            return [ReviewComment(**c) for c in comments_data]
        return None
    finally:
        await r.aclose()


async def set_cached_review(
    redis_pool: redis.ConnectionPool,
    diff_hash: str,
    ruleset_version: str,
    model: str,
    comments: list[ReviewComment],
) -> None:
    """Cache review in Redis with 24-hour TTL."""
    key = f"review:{diff_hash}:{ruleset_version}:{model}"
    r = redis.Redis(connection_pool=redis_pool)
    try:
        data = json.dumps([asdict(c) for c in comments])
        await r.setex(key, 86400, data)
    finally:
        await r.aclose()
