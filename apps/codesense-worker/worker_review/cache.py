# apps/codesense-worker/worker_review/cache.py
import json
import hashlib
from typing import List, Optional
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
    model: str
) -> Optional[List[ReviewComment]]:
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
        await r.close()


async def set_cached_review(
    redis_pool: redis.ConnectionPool,
    diff_hash: str,
    ruleset_version: str,
    model: str,
    comments: List[ReviewComment]
) -> None:
    """Cache review in Redis with 24-hour TTL."""
    key = f"review:{diff_hash}:{ruleset_version}:{model}"
    r = redis.Redis(connection_pool=redis_pool)
    try:
        data = json.dumps([asdict(c) for c in comments])
        await r.setex(key, 86400, data)  # 24 hours = 86400 seconds
    finally:
        await r.close()