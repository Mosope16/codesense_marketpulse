# apps/codesense-api-gateway/tests/test_github_webhook.py
import pytest
from fastapi.testclient import TestClient
from app.main import app


def test_webhook_rejects_invalid_signature():
    client = TestClient(app)
    payload = b'{"action": "opened", "number": 1}'
    # No X-Hub-Signature-256 header
    response = client.post("/api/v1/github/webhook", content=payload)
    assert response.status_code == 401


def test_webhook_accepts_valid_signature():
    client = TestClient(app)
    # Provide a complete valid payload that matches WebhookPayload model
    import json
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
            "patch_url": "https://github.com/test/repo/pull/1.patch"
        },
        "repository": {
            "id": 456,
            "name": "repo",
            "full_name": "test/repo",
            "owner": {"login": "testuser"},
            "private": False,
            "html_url": "https://github.com/test/repo",
            "default_branch": "main"
        },
        "installation": {
            "id": 789,
            "account": {"login": "testuser"},
            "repository_selection": "all",
            "permissions": {"contents": "read"},
            "events": ["pull_request"],
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T00:00:00Z"
        },
        "sender": {"login": "testuser"}
    }
    payload = json.dumps(payload_dict).encode()
    # Valid signature (test will compute it)
    import hmac, hashlib
    secret = "test_secret"
    signature = "sha256=" + hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    response = client.post(
        "/api/v1/github/webhook",
        content=payload,
        headers={"X-Hub-Signature-256": signature}
    )
    assert response.status_code == 200