from __future__ import annotations

import json
from importlib import import_module
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient
from portfolio_shared.config import settings

from app.github import service as github_service_module
from app.github.models import Repository
from app.main import app

github_router = import_module("app.github.router")
INSTALLATION_ID = 789
GITHUB_USER_ID = 321
HTTP_OK = 200
HTTP_UNAUTHORIZED = 401
HTTP_CONFLICT = 409
HTTP_SEE_OTHER = 303


class FakeRedis:
    def __init__(self) -> None:
        self.values: dict[str, str] = {}
        self.sets: dict[str, set[str]] = {}

    async def get(self, key: str) -> str | None:
        return self.values.get(key)

    async def set(self, key: str, value: str, **kwargs: object) -> None:
        self.values[key] = value

    async def setex(self, key: str, seconds: int, value: str) -> None:
        self.values[key] = value

    async def sadd(self, key: str, value: str) -> None:
        self.sets.setdefault(key, set()).add(value)

    async def expire(self, key: str, seconds: int) -> None:
        return None

    async def smembers(self, key: str) -> set[str]:
        return self.sets.get(key, set())

    async def delete(self, *keys: str) -> None:
        for key in keys:
            self.values.pop(key, None)
            self.sets.pop(key, None)


@pytest.mark.asyncio
async def test_get_user_installation_uses_list_endpoint_and_finds_installation(monkeypatch):
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict:
            return {"installations": [{"id": INSTALLATION_ID, "account": {"login": "acme"}}]}

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def get(self, url: str, **kwargs):
            assert url == "https://api.github.com/user/installations"
            assert kwargs["headers"]["Authorization"] == "Bearer user-token"
            return FakeResponse()

    monkeypatch.setattr(github_service_module.httpx, "AsyncClient", lambda **_kwargs: FakeClient())
    service = github_service_module.GitHubService()

    installation = await service.get_user_installation(INSTALLATION_ID, "user-token")

    assert installation["id"] == INSTALLATION_ID


@pytest.mark.asyncio
async def test_get_authenticated_user_reads_only_the_github_profile(monkeypatch):
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict:
            return {
                "id": GITHUB_USER_ID,
                "login": "reviewer",
                "name": None,
                "avatar_url": None,
                "html_url": "https://github.com/reviewer",
            }

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def get(self, url: str, **kwargs):
            assert url == "https://api.github.com/user"
            assert kwargs["headers"]["Authorization"] == "Bearer user-token"
            return FakeResponse()

    monkeypatch.setattr(github_service_module.httpx, "AsyncClient", lambda **_kwargs: FakeClient())
    service = github_service_module.GitHubService()

    user = await service.get_authenticated_user("user-token")

    assert user["id"] == GITHUB_USER_ID
    assert user["login"] == "reviewer"


def test_installation_oauth_lists_verified_repositories_and_saves_review_selection(monkeypatch):
    redis = FakeRedis()
    monkeypatch.setattr(github_router, "get_redis", lambda: redis)
    monkeypatch.setattr(settings, "github_app_slug", "codesense")
    monkeypatch.setattr(settings, "github_client_id", "client-id")
    monkeypatch.setattr(settings, "github_client_secret", "client-secret")

    async def exchange_oauth_code(code: str, redirect_uri: str) -> dict:
        assert code == "oauth-code"
        assert redirect_uri == settings.github_oauth_redirect_url
        return {
            "access_token": "user-token",
            "refresh_token": "refresh-token",
            "expires_in": 28_800,
            "refresh_token_expires_in": 15_552_000,
        }

    async def get_user_installation(installation_id: int, access_token: str) -> dict:
        assert installation_id == INSTALLATION_ID
        assert access_token == "user-token"
        return {"id": installation_id}

    async def get_authenticated_user(access_token: str) -> dict:
        assert access_token == "user-token"
        return {
            "id": 321,
            "login": "sope",
            "name": "Sope",
            "avatar_url": "https://avatars.githubusercontent.com/u/321",
            "html_url": "https://github.com/sope",
        }

    async def persist_github_account(_user: dict, installation_id: int | None = None) -> dict:
        return {
            "id": 321,
            "login": "sope",
            "name": "Sope",
            "avatar_url": "https://avatars.githubusercontent.com/u/321",
            "html_url": "https://github.com/sope",
            "workspace_id": "workspace-321",
            "workspace_name": "sope's workspace",
            "installation_id": installation_id,
        }

    async def get_user_installation_repositories(installation_id: int, access_token: str) -> list[Repository]:
        assert installation_id == INSTALLATION_ID
        assert access_token == "user-token"
        return [
            Repository(
                id=123,
                name="api",
                full_name="acme/api",
                owner={"login": "acme"},
                private=True,
                html_url="https://github.com/acme/api",
                default_branch="main",
                description="API service",
            ),
            Repository(
                id=456,
                name="web",
                full_name="acme/web",
                owner={"login": "acme"},
                private=False,
                html_url="https://github.com/acme/web",
                default_branch="main",
            ),
        ]

    monkeypatch.setattr(github_router.github_service, "exchange_oauth_code", exchange_oauth_code)
    monkeypatch.setattr(github_router.github_service, "get_user_installation", get_user_installation)
    monkeypatch.setattr(github_router.github_service, "get_authenticated_user", get_authenticated_user)
    monkeypatch.setattr(github_router, "_persist_github_account", persist_github_account)
    monkeypatch.setattr(
        github_router.github_service,
        "get_user_installation_repositories",
        get_user_installation_repositories,
    )

    client = TestClient(app)
    install_response = client.get("/api/v1/github/install-url")
    assert install_response.status_code == HTTP_OK
    install_url = install_response.json()["url"]
    assert urlparse(install_url).hostname == "github.com"
    assert "/apps/codesense/installations/new" in urlparse(install_url).path

    oauth_response = client.post(
        "/api/v1/github/oauth/start",
        json={"installation_id": INSTALLATION_ID},
    )
    assert oauth_response.status_code == HTTP_OK
    authorization_url = oauth_response.json()["url"]
    state = parse_qs(urlparse(authorization_url).query)["state"][0]

    callback_response = client.get(
        "/api/v1/github/oauth/callback",
        params={"code": "oauth-code", "state": state},
        follow_redirects=False,
    )
    assert callback_response.status_code == HTTP_SEE_OTHER
    assert callback_response.headers["location"].endswith("/install?github=connected")
    assert "codesense_github_session" in client.cookies

    repositories_response = client.get("/api/v1/github/repositories")
    assert repositories_response.status_code == HTTP_OK
    repositories = repositories_response.json()["repositories"]
    assert [repository["id"] for repository in repositories] == ["123", "456"]
    assert all(repository["automatedReviews"] for repository in repositories)

    save_response = client.put(
        "/api/v1/github/repositories",
        json={"repository_ids": [123]},
    )
    assert save_response.status_code == HTTP_OK
    assert save_response.json() == {"enabled_count": 1}

    updated_response = client.get("/api/v1/github/repositories")
    updated_repositories = updated_response.json()["repositories"]
    assert [repo["automatedReviews"] for repo in updated_repositories] == [True, False]


def test_github_sign_in_creates_account_without_repository_access(monkeypatch):
    redis = FakeRedis()
    monkeypatch.setattr(github_router, "get_redis", lambda: redis)

    async def exchange_oauth_code(code: str, redirect_uri: str) -> dict:
        assert code == "signin-code"
        assert redirect_uri == settings.github_oauth_redirect_url
        return {"access_token": "identity-token"}

    async def get_authenticated_user(access_token: str) -> dict:
        assert access_token == "identity-token"
        return {
            "id": 654,
            "login": "reviewer",
            "name": None,
            "avatar_url": None,
            "html_url": "https://github.com/reviewer",
        }

    async def persist_github_account(_user: dict, installation_id: int | None = None) -> dict:
        return {
            "id": 654,
            "login": "reviewer",
            "name": None,
            "avatar_url": None,
            "html_url": "https://github.com/reviewer",
            "workspace_id": "workspace-654",
            "workspace_name": "reviewer's workspace",
            "installation_id": installation_id,
        }

    async def list_user_installations(_access_token: str) -> list[dict]:
        return []

    monkeypatch.setattr(github_router.github_service, "exchange_oauth_code", exchange_oauth_code)
    monkeypatch.setattr(github_router.github_service, "get_authenticated_user", get_authenticated_user)
    monkeypatch.setattr(github_router.github_service, "list_user_installations", list_user_installations)
    monkeypatch.setattr(github_router, "_persist_github_account", persist_github_account)

    client = TestClient(app)
    start_response = client.post("/api/v1/github/auth/start", json={"intent": "signup"})
    assert start_response.status_code == HTTP_OK
    authorization_url = start_response.json()["url"]
    query = parse_qs(urlparse(authorization_url).query)
    assert "scope" not in query
    state = query["state"][0]

    callback_response = client.get(
        "/api/v1/github/oauth/callback",
        params={"code": "signin-code", "state": state},
        follow_redirects=False,
    )
    assert callback_response.status_code == HTTP_SEE_OTHER
    assert callback_response.headers["location"].endswith("/dashboard")
    assert "Path=/;" in callback_response.headers["set-cookie"]

    account_response = client.get("/api/v1/github/auth/me")
    assert account_response.status_code == HTTP_OK
    assert account_response.json()["user"]["login"] == "reviewer"
    assert account_response.json()["workspace"]["name"] == "reviewer's workspace"
    assert account_response.json()["github_app_installed"] is False
    assert "access_token" not in account_response.json()

    repositories_response = client.get("/api/v1/github/repositories")
    assert repositories_response.status_code == HTTP_OK
    assert repositories_response.json() == {"installation_id": None, "repositories": []}
    assert client.put(
        "/api/v1/github/repositories",
        json={"repository_ids": []},
    ).status_code == HTTP_CONFLICT

    logout_response = client.post("/api/v1/github/auth/logout")
    assert logout_response.status_code == HTTP_OK
    assert client.get("/api/v1/github/auth/me").status_code == HTTP_UNAUTHORIZED


def test_github_sign_in_reattaches_persisted_installation(monkeypatch):
    redis = FakeRedis()
    monkeypatch.setattr(github_router, "get_redis", lambda: redis)

    async def exchange_oauth_code(code: str, redirect_uri: str) -> dict:
        return {"access_token": "identity-token"}

    async def get_authenticated_user(access_token: str) -> dict:
        return {
            "id": 654,
            "login": "reviewer",
            "name": None,
            "avatar_url": None,
            "html_url": "https://github.com/reviewer",
        }

    async def persist_github_account(_user: dict, installation_id: int | None = None) -> dict:
        return {
            "id": 654,
            "login": "reviewer",
            "name": None,
            "avatar_url": None,
            "html_url": "https://github.com/reviewer",
            "workspace_id": "workspace-654",
            "workspace_name": "reviewer's workspace",
            "installation_id": INSTALLATION_ID,
        }

    monkeypatch.setattr(github_router.github_service, "exchange_oauth_code", exchange_oauth_code)
    monkeypatch.setattr(github_router.github_service, "get_authenticated_user", get_authenticated_user)
    monkeypatch.setattr(github_router, "_persist_github_account", persist_github_account)

    client = TestClient(app)
    start_response = client.post("/api/v1/github/auth/start", json={"intent": "signin"})
    state = parse_qs(urlparse(start_response.json()["url"]).query)["state"][0]

    callback_response = client.get(
        "/api/v1/github/oauth/callback",
        params={"code": "signin-code", "state": state},
        follow_redirects=False,
    )
    assert callback_response.status_code == HTTP_SEE_OTHER
    me = client.get("/api/v1/github/auth/me")
    assert me.status_code == HTTP_OK
    assert me.json()["github_app_installed"] is True


def test_list_pull_requests_filters_to_enabled_repositories(monkeypatch):
    redis = FakeRedis()
    redis.values[f"codesense:github:installation:{INSTALLATION_ID}:enabled-repositories"] = json.dumps([123])
    redis.values["codesense:github:session:sess-pr"] = json.dumps(
        {
            "access_token": "user-token",
            "installation_id": INSTALLATION_ID,
            "user": {"id": 321, "login": "sope"},
            "workspace": {"id": "ws-1", "name": "sope's workspace"},
        }
    )
    monkeypatch.setattr(github_router, "get_redis", lambda: redis)

    async def get_repos(_installation_id: int, _token: str) -> list[Repository]:
        return [
            Repository(
                id=123,
                name="enabled-repo",
                full_name="acme/enabled-repo",
                owner={"login": "acme"},
                private=False,
                html_url="https://github.com/acme/enabled-repo",
                default_branch="main",
            ),
            Repository(
                id=456,
                name="disabled-repo",
                full_name="acme/disabled-repo",
                owner={"login": "acme"},
                private=False,
                html_url="https://github.com/acme/disabled-repo",
                default_branch="main",
            ),
        ]

    async def list_prs(owner: str, repo: str, _token: str) -> list[dict]:
        assert (owner, repo) == ("acme", "enabled-repo")
        return [
            {
                "id": 999,
                "number": 1,
                "title": "test PR",
                "state": "open",
                "html_url": "https://github.com/acme/enabled-repo/pull/1",
                "updated_at": "2026-12-29T14:00:00Z",
                "draft": False,
                "user": {"login": "sope"},
                "head": {"ref": "feature", "sha": "abc123"},
                "base": {"ref": "main"},
            }
        ]

    monkeypatch.setattr(github_router.github_service, "get_user_installation_repositories", get_repos)
    monkeypatch.setattr(github_router.github_service, "list_pull_requests", list_prs)

    client = TestClient(app)
    client.cookies.set("codesense_github_session", "sess-pr")
    response = client.get("/api/v1/github/pull-requests")
    assert response.status_code == HTTP_OK
    body = response.json()
    assert body["installation_id"] == INSTALLATION_ID
    assert len(body["pull_requests"]) == 1
    assert body["pull_requests"][0]["title"] == "test PR"
    assert body["pull_requests"][0]["repoName"] == "enabled-repo"
