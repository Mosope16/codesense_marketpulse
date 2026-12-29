import json
from dataclasses import asdict
from unittest.mock import AsyncMock, patch

import pytest

from worker_review.cache import compute_diff_hash, get_cached_review, set_cached_review
from worker_review.llm import ReviewComment


def test_compute_diff_hash_changes_with_inputs() -> None:
    base = compute_diff_hash("diff-a", "v1", "claude")
    assert len(base) == 32
    assert compute_diff_hash("diff-b", "v1", "claude") != base
    assert compute_diff_hash("diff-a", "v2", "claude") != base
    assert compute_diff_hash("diff-a", "v1", "gpt") != base


@pytest.mark.asyncio
async def test_get_and_set_cached_review_round_trip() -> None:
    comment = ReviewComment(
        file="src/app.py",
        line=4,
        side="RIGHT",
        severity="warning",
        message="Check None.",
        suggestion="Add guard.",
        confidence=0.85,
    )
    fake_client = AsyncMock()
    fake_client.get.return_value = None

    with patch("worker_review.cache.redis.Redis", return_value=fake_client):
        assert await get_cached_review(AsyncMock(), "hash", "v1", "model") is None
        await set_cached_review(AsyncMock(), "hash", "v1", "model", [comment])

    fake_client.setex.assert_awaited_once_with(
        "review:hash:v1:model",
        86400,
        json.dumps([asdict(comment)]),
    )

    fake_client.get.return_value = json.dumps([asdict(comment)])
    with patch("worker_review.cache.redis.Redis", return_value=fake_client):
        cached = await get_cached_review(AsyncMock(), "hash", "v1", "model")

    assert cached == [comment]
