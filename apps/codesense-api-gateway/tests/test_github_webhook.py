# apps/codesense-api-gateway/tests/test_github_webhook.py
import hashlib
import hmac
import importlib
import json
import os
from unittest.mock import AsyncMock, Mock, call, patch

import pytest
from fastapi.testclient import TestClient

# Set the webhook secret for testing before importing app
os.environ["GITHUB_WEBHOOK_SECRET"] = "test_secret"

from app.github.models import WebhookPayload
from app.main import app

HTTP_200_OK = 200
HTTP_401_UNAUTHORIZED = 401


def test_webhook_rejects_missing_signature_header():
    client = TestClient(app)
    payload = b'{"action": "opened", "number": 1}'
    # No X-Hub-Signature-256 header
    response = client.post("/api/v1/github/webhook", content=payload)
    assert response.status_code == HTTP_401_UNAUTHORIZED
    assert response.json()["message"] == "Missing X-Hub-Signature-256 header"


def test_webhook_rejects_invalid_signature():
    client = TestClient(app)
    payload = b'{"action": "opened", "number": 1}'
    # Invalid signature header
    response = client.post(
        "/api/v1/github/webhook", content=payload, headers={"X-Hub-Signature-256": "sha256=invalid"}
    )
    assert response.status_code == HTTP_401_UNAUTHORIZED
    assert response.json()["message"] == "Invalid signature"


def test_webhook_accepts_valid_signature():
    client = TestClient(app)
    # Provide a complete valid payload that matches WebhookPayload model
    payload_dict = {
        "action": "opened",
        "number": 1,
        "pull_request": {
            "id": 123,
            "number": 1,
            "title": "Test PR",
            "state": "open",
            "user": {"login": "testuser"},
            "head": {"sha": "abc123", "ref": "feature-branch"},
            "base": {"sha": "def456", "ref": "main"},
            "draft": False,
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T00:00:00Z",
            "merged_at": None,
            "html_url": "https://github.com/test/repo/pull/1",
            "diff_url": "https://github.com/test/repo/pull/1.diff",
            "patch_url": "https://github.com/test/repo/pull/1.patch",
        },
        "repository": {
            "id": 456,
            "name": "repo",
            "full_name": "test/repo",
            "owner": {"login": "testuser"},
            "private": False,
            "html_url": "https://github.com/test/repo",
            "default_branch": "main",
        },
        "installation": {
            "id": 789,
            "account": {"login": "testuser"},
            "repository_selection": "all",
            "permissions": {"contents": "read"},
            "events": ["pull_request"],
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T00:00:00Z",
        },
        "sender": {"login": "testuser"},
    }
    payload = json.dumps(payload_dict).encode()
    # Valid signature (test will compute it)
    secret = "test_secret"
    signature = "sha256=" + hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    response = client.post(
        "/api/v1/github/webhook", content=payload, headers={"X-Hub-Signature-256": signature}
    )
    assert response.status_code == HTTP_200_OK


def test_installation_deleted_webhook_cleans_up_sessions():
    client = TestClient(app)
    payload = json.dumps(
        {
            "action": "deleted",
            "installation": {"id": 789},
        }
    ).encode()
    signature = "sha256=" + hmac.new(b"test_secret", payload, hashlib.sha256).hexdigest()
    redis = AsyncMock()
    redis.smembers.return_value = {"session-id"}

    clear_accounts = AsyncMock()
    with (
        patch("app.github.router.get_redis", return_value=redis),
        patch("app.github.router._clear_installation_accounts", clear_accounts),
    ):
        response = client.post(
            "/api/v1/github/webhook",
            content=payload,
            headers={
                "X-GitHub-Event": "installation",
                "X-Hub-Signature-256": signature,
            },
        )

    assert response.status_code == HTTP_200_OK
    clear_accounts.assert_awaited_once_with(789)
    redis.delete.assert_has_awaits(
        [
            call("codesense:github:session:session-id"),
            call(
                "codesense:github:installation:789:enabled-repositories",
                "codesense:github:installation:789:sessions",
            ),
        ]
    )


@pytest.mark.asyncio
async def test_pull_request_event_queues_review_with_check_run_and_commit(monkeypatch):
    github_router = importlib.import_module("app.github.router")

    class FakeRedis:
        async def get(self, _key):
            return None

    monkeypatch.setattr(github_router, "get_redis", FakeRedis)
    get_pull_request_diff = AsyncMock(return_value="diff")
    monkeypatch.setattr(
        github_router.github_service,
        "get_pull_request_diff",
        get_pull_request_diff,
    )
    monkeypatch.setattr(
        github_router.github_service,
        "create_check_run",
        AsyncMock(return_value={"id": 987}),
    )
    send_task = Mock()
    monkeypatch.setattr(github_router.celery_app, "send_task", send_task)
    payload = WebhookPayload.model_validate(
        {
            "action": "opened",
            "pull_request": {
                "id": 123,
                "number": 7,
                "title": "Add feature",
                "state": "open",
                "user": {"login": "author"},
                "head": {"sha": "head-sha", "ref": "feature"},
                "base": {"sha": "base-sha", "ref": "main"},
                "created_at": "2026-01-01T00:00:00Z",
                "updated_at": "2026-01-01T00:00:00Z",
                "html_url": "https://github.com/acme/repo/pull/7",
                "diff_url": "https://github.com/acme/repo/pull/7.diff",
                "patch_url": "https://github.com/acme/repo/pull/7.patch",
            },
            "repository": {
                "id": 456,
                "name": "repo",
                "full_name": "acme/repo",
                "owner": {"login": "acme"},
                "private": False,
                "html_url": "https://github.com/acme/repo",
                "default_branch": "main",
            },
            "installation": {"id": 789},
        }
    )

    await github_router.handle_pull_request_event(payload)

    get_pull_request_diff.assert_not_awaited()
    send_task.assert_called_once_with(
        "worker_review.tasks.review_pull_request",
        args=[
            {
                "installation_id": 789,
                "pr_number": 7,
                "repo_owner": "acme",
                "repo_name": "repo",
                "check_run_id": 987,
                "head_sha": "head-sha",
            }
        ],
        kwargs={},
    )


@pytest.mark.asyncio
async def test_check_run_rerequest_queues_review(monkeypatch):
    github_router = importlib.import_module("app.github.router")
    redis = AsyncMock()
    redis.get.return_value = None
    create_check_run = AsyncMock(return_value={"id": 654})
    send_task = Mock()

    monkeypatch.setattr(github_router, "get_redis", lambda: redis)
    monkeypatch.setattr(github_router.github_service, "create_check_run", create_check_run)
    monkeypatch.setattr(github_router.celery_app, "send_task", send_task)

    payload = WebhookPayload.model_validate(
        {
            "action": "rerequested",
            "check_run": {
                "head_sha": "re-sha",
                "pull_requests": [{"number": 9}],
            },
            "repository": {
                "id": 456,
                "name": "repo",
                "full_name": "acme/repo",
                "owner": {"login": "acme"},
                "private": False,
                "html_url": "https://github.com/acme/repo",
                "default_branch": "main",
            },
            "installation": {"id": 789},
        }
    )

    await github_router.handle_check_run_event(payload)

    create_check_run.assert_awaited_once()
    send_task.assert_called_once_with(
        "worker_review.tasks.review_pull_request",
        args=[
            {
                "installation_id": 789,
                "pr_number": 9,
                "repo_owner": "acme",
                "repo_name": "repo",
                "check_run_id": 654,
                "head_sha": "re-sha",
            }
        ],
        kwargs={},
    )
