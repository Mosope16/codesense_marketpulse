# apps/codesense-worker/tests/test_review_worker.py
from unittest.mock import AsyncMock, patch

import pytest
from worker_review import llm
from worker_review.llm import (
    LLMConfigurationError,
    ReviewComment,
    ReviewOutputError,
    analyze_diff,
    completion,
)
from worker_review.tasks import _complete_check_run, _post_review_comments


@pytest.mark.asyncio
async def test_analyze_diff_returns_structured_comments():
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
async def test_analyze_diff_handles_invalid_json():
    with patch("worker_review.llm.completion", return_value="not json"):
        with pytest.raises(ReviewOutputError, match="invalid JSON"):
            await analyze_diff("code", "test.py", {})


@pytest.mark.asyncio
async def test_completion_calls_configured_litellm_provider(monkeypatch):
    monkeypatch.setattr(llm.settings, "llm_api_key", "test-api-key")
    monkeypatch.setattr(llm.settings, "default_llm_provider", "anthropic")
    monkeypatch.setattr(llm.settings, "default_llm_model", "claude-test")
    monkeypatch.setattr(llm.settings, "llm_temperature", 0.2)
    monkeypatch.setattr(llm.settings, "llm_max_tokens", 2048)
    provider_call = AsyncMock(return_value={"choices": [{"message": {"content": "[]"}}]})
    monkeypatch.setattr(llm, "acompletion", provider_call)

    assert await completion("Review this diff") == "[]"
    provider_call.assert_awaited_once()
    kwargs = provider_call.await_args.kwargs
    assert kwargs["model"] == "anthropic/claude-test"
    assert kwargs["api_key"] == "test-api-key"
    assert kwargs["messages"][0]["content"] == llm.SYSTEM_PROMPT
    assert kwargs["messages"][1]["content"] == "Review this diff"
    assert kwargs["max_tokens"] == 2048
    assert kwargs["temperature"] == 0.2


@pytest.mark.asyncio
async def test_completion_uses_supported_temperature_for_claude_sonnet_5(monkeypatch):
    monkeypatch.setattr(llm.settings, "llm_api_key", "test-api-key")
    monkeypatch.setattr(llm.settings, "default_llm_provider", "anthropic")
    monkeypatch.setattr(llm.settings, "default_llm_model", "claude-sonnet-5-5")
    monkeypatch.setattr(llm.settings, "llm_temperature", 0.1)
    provider_call = AsyncMock(return_value={"choices": [{"message": {"content": "[]"}}]})
    monkeypatch.setattr(llm, "acompletion", provider_call)

    await completion("Review this diff")

    assert provider_call.await_args.kwargs["temperature"] == 1.0


@pytest.mark.asyncio
async def test_completion_requires_a_provider_api_key(monkeypatch):
    monkeypatch.setattr(llm.settings, "llm_api_key", None)
    monkeypatch.setattr(llm.settings, "anthropic_api_key", None)

    with pytest.raises(LLMConfigurationError, match="LLM_API_KEY"):
        await completion("Review this diff")


@pytest.mark.asyncio
async def test_review_comments_are_posted_with_current_commit_and_suggestion():
    github_service = AsyncMock()
    job = {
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
async def test_review_check_run_is_completed_with_findings():
    github_service = AsyncMock()
    job = {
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
