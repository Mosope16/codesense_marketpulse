# apps/codesense-worker/tests/test_review_worker.py
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from worker_review import llm
from worker_review.llm import (
    LLMConfigurationError,
    ReviewComment,
    ReviewOutputError,
    analyze_diff,
    completion,
)
from worker_review.tasks import (
    ReviewJob,
    _complete_check_run,
    _load_ruleset_for_job,
    _persist_review_results,
    _post_review_comments,
    _publish_review_complete,
    _ruleset_version,
)


@pytest.mark.asyncio
async def test_analyze_diff_returns_structured_comments() -> None:
    mock_response = """
    [
        {"file": "test.py", "line": 10, "side": "RIGHT", "severity": "warning",
         "message": "Unused variable", "suggestion": "Remove or use", "confidence": 0.9}
    ]
    """
    with patch("worker_review.llm.completion", return_value=mock_response):
        comments = await analyze_diff("def foo():\n    x = 1\n    return 2", "test.py", {})
        assert len(comments) == 1
        assert comments[0].file == "test.py"
        assert comments[0].line == 10
        assert comments[0].severity == "warning"


@pytest.mark.asyncio
async def test_analyze_diff_handles_invalid_json() -> None:
    with (
        patch("worker_review.llm.completion", return_value="not json"),
        pytest.raises(ReviewOutputError, match="invalid JSON"),
    ):
        await analyze_diff("code", "test.py", {})


@pytest.mark.asyncio
async def test_completion_calls_configured_litellm_provider(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(llm.settings, "llm_api_key", "test-api-key")
    monkeypatch.setattr(llm.settings, "default_llm_provider", "anthropic")
    monkeypatch.setattr(llm.settings, "default_llm_model", "claude-test")
    monkeypatch.setattr(llm.settings, "llm_temperature", 0.2)
    monkeypatch.setattr(llm.settings, "llm_max_tokens", 2048)
    provider_call = AsyncMock(return_value={"choices": [{"message": {"content": "[]"}}]})
    monkeypatch.setattr(llm, "acompletion", provider_call)

    assert await completion("Review this diff") == "[]"
    provider_call.assert_awaited_once()
    assert provider_call.await_args is not None
    kwargs = provider_call.await_args.kwargs
    assert kwargs["model"] == "anthropic/claude-test"
    assert kwargs["api_key"] == "test-api-key"
    assert kwargs["messages"][0]["content"] == llm.SYSTEM_PROMPT
    assert kwargs["messages"][1]["content"] == "Review this diff"
    assert kwargs["max_tokens"] == 2048
    assert kwargs["temperature"] == 0.2


@pytest.mark.asyncio
async def test_completion_uses_supported_temperature_for_claude_sonnet_5(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(llm.settings, "llm_api_key", "test-api-key")
    monkeypatch.setattr(llm.settings, "default_llm_provider", "anthropic")
    monkeypatch.setattr(llm.settings, "default_llm_model", "claude-sonnet-5-5")
    monkeypatch.setattr(llm.settings, "llm_temperature", 0.1)
    provider_call = AsyncMock(return_value={"choices": [{"message": {"content": "[]"}}]})
    monkeypatch.setattr(llm, "acompletion", provider_call)

    await completion("Review this diff")

    assert provider_call.await_args is not None
    assert provider_call.await_args.kwargs["temperature"] == 1.0


@pytest.mark.asyncio
async def test_completion_requires_a_provider_api_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(llm.settings, "default_llm_provider", "anthropic")
    monkeypatch.setattr(llm.settings, "default_llm_model", "claude-sonnet-5-5")
    monkeypatch.setattr(llm.settings, "llm_api_key", None)
    monkeypatch.setattr(llm.settings, "anthropic_api_key", None)
    monkeypatch.setattr(llm.settings, "openai_api_key", None)
    monkeypatch.setattr(llm.settings, "gemini_api_key", None)

    with pytest.raises(LLMConfigurationError, match="LLM_API_KEY"):
        await completion("Review this diff")


@pytest.mark.asyncio
async def test_completion_supports_google_gemini_provider(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(llm.settings, "llm_api_key", None)
    monkeypatch.setattr(llm.settings, "gemini_api_key", "test-gemini-key")
    monkeypatch.setattr(llm.settings, "default_llm_provider", "google")
    monkeypatch.setattr(llm.settings, "default_llm_model", "gemini-3.5-flash-lite")
    provider_call = AsyncMock(return_value={"choices": [{"message": {"content": "[]"}}]})
    monkeypatch.setattr(llm, "acompletion", provider_call)

    assert await completion("Review this diff") == "[]"
    assert provider_call.await_args is not None
    kwargs = provider_call.await_args.kwargs
    assert kwargs["model"] == "gemini/gemini-3.5-flash-lite"
    assert kwargs["api_key"] == "test-gemini-key"


@pytest.mark.asyncio
async def test_review_comments_are_posted_with_current_commit_and_suggestion() -> None:
    github_service = AsyncMock()
    job: ReviewJob = {
        "installation_id": 789,
        "pr_number": 12,
        "repo_owner": "acme",
        "repo_name": "api",
        "check_run_id": 345,
        "head_sha": "commit-sha",
    }
    comments = [
        ReviewComment(
            file="src/api.py",
            line=18,
            side="RIGHT",
            severity="warning",
            message="This can fail on empty input.",
            suggestion="Return early when the input is empty.",
            confidence=0.92,
        )
    ]

    await _post_review_comments(github_service, job, comments)

    params = github_service.post_review_comment.await_args.args[0]
    assert params.commit_id == "commit-sha"
    assert params.path == "src/api.py"
    assert params.line == 18
    assert "Suggested fix" in params.body
    assert "Return early when the input is empty." in params.body


@pytest.mark.asyncio
async def test_review_check_run_is_completed_with_findings() -> None:
    github_service = AsyncMock()
    job: ReviewJob = {
        "installation_id": 789,
        "pr_number": 12,
        "repo_owner": "acme",
        "repo_name": "api",
        "check_run_id": 345,
        "head_sha": "commit-sha",
    }

    await _complete_check_run(github_service, job, comments_count=2)

    kwargs = github_service.update_check_run.await_args.kwargs
    assert kwargs["check_run_id"] == 345
    assert kwargs["check_run"].status == "completed"
    assert kwargs["check_run"].conclusion == "neutral"
    assert "2 review finding" in kwargs["check_run"].output.summary


@pytest.mark.asyncio
async def test_publish_review_complete_targets_review_id_channel() -> None:
    fake_client = AsyncMock()
    job: ReviewJob = {
        "installation_id": 789,
        "pr_number": 12,
        "repo_owner": "acme",
        "repo_name": "api",
        "check_run_id": None,
        "head_sha": "commit-sha",
        "review_id": "rev-123",
    }
    with patch("worker_review.tasks.redis.Redis", return_value=fake_client):
        await _publish_review_complete(AsyncMock(), job, comments_count=3)

    fake_client.publish.assert_awaited_once()
    channel, raw_payload = fake_client.publish.await_args.args
    assert channel == "review:rev-123"
    assert '"status": "completed"' in raw_payload
    assert '"comments_count": 3' in raw_payload


@pytest.mark.asyncio
async def test_persist_review_results_and_load_ruleset_for_job() -> None:
    from app.review.models import Review, ReviewStatus, RuleSet
    from app.review.models import ReviewComment as DbReviewComment
    from portfolio_shared.database import Base
    from sqlalchemy import select
    from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
    from sqlalchemy.pool import StaticPool

    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    session_local = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with session_local() as db:
        db.add(
            RuleSet(
                installation_id=789,
                name="default-rules",
                rules='{"severity_threshold": "high"}',
                is_default=True,
            )
        )
        await db.commit()

    job: ReviewJob = {
        "installation_id": 789,
        "pr_number": 12,
        "repo_owner": "acme",
        "repo_name": "api",
        "check_run_id": None,
        "head_sha": "commit-sha",
    }
    comments = [
        ReviewComment(
            file="src/api.py",
            line=18,
            side="RIGHT",
            severity="warning",
            message="Empty input.",
            suggestion="Guard early.",
            confidence=0.9,
        )
    ]

    with patch("worker_review.tasks.async_session_factory", session_local):
        ruleset = await _load_ruleset_for_job(job)
        assert ruleset == {"severity_threshold": "high"}
        assert _ruleset_version(ruleset) != _ruleset_version({})
        review_id = await _persist_review_results(job, comments)

    async with session_local() as db:
        review = (
            await db.execute(select(Review).where(Review.id == review_id))
        ).scalar_one()
        assert review.status == ReviewStatus.COMPLETED
        saved_comments = (
            await db.execute(select(DbReviewComment).where(DbReviewComment.review_id == review_id))
        ).scalars().all()
        assert len(saved_comments) == 1
        assert saved_comments[0].file_path == "src/api.py"
        assert saved_comments[0].line_number == 18

    await engine.dispose()


@pytest.mark.asyncio
async def test_send_review_notification_respects_preferences() -> None:
    from worker_review.tasks import _send_review_notification

    job: ReviewJob = {
        "installation_id": 789,
        "pr_number": 12,
        "repo_owner": "acme",
        "repo_name": "api",
        "check_run_id": None,
        "head_sha": "commit-sha",
    }
    fake_client = AsyncMock()
    with (
        patch("worker_review.tasks.redis.Redis", return_value=fake_client),
        patch(
            "worker_review.tasks._load_preferences",
            AsyncMock(return_value={"notify_on_complete": False}),
        ),
    ):
        await _send_review_notification(MagicMock(), job, "completed", "Done")
    fake_client.publish.assert_not_awaited()

    with (
        patch("worker_review.tasks.redis.Redis", return_value=fake_client),
        patch(
            "worker_review.tasks._load_preferences",
            AsyncMock(return_value={"notify_on_complete": True}),
        ),
        patch("worker_review.tasks.settings.notification_webhook_url", None),
    ):
        await _send_review_notification(MagicMock(), job, "completed", "Found 1 finding(s).")
    fake_client.publish.assert_awaited_once()
    channel = fake_client.publish.await_args.args[0]
    assert channel == "notifications:789"
