# apps/codesense-api-gateway/app/github/router.py
import hmac
import json
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Header, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from jose import JWTError, jwt
from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.config import settings
from portfolio_shared.database import async_session_factory
from portfolio_shared.redis import get_redis
from pydantic import BaseModel, Field, ValidationError

from app.accounts.service import clear_github_installation, upsert_github_account
from app.github.models import CheckRun, CheckRunOutput, Repository, WebhookPayload
from app.github.service import GitHubService
from app.github.webhook import verify_signature

router = APIRouter(prefix="/github", tags=["github"])

github_service = GitHubService()
celery_app = create_celery_app("codesense-api-gateway")
INSTALL_STATE_COOKIE = "codesense_github_install_state"
OAUTH_STATE_COOKIE = "codesense_github_oauth_state"
SESSION_COOKIE = "codesense_github_session"
INSTALL_STATE_TTL = 600
SESSION_TTL = 60 * 60 * 24 * 180


class OAuthStartRequest(BaseModel):
    installation_id: int = Field(gt=0)


class GitHubSignInRequest(BaseModel):
    intent: str = Field(pattern="^(signin|signup)$")


class RepositoryReviewSelection(BaseModel):
    repository_ids: list[int]


def _encode_state(claims: dict[str, Any], expires_in: int) -> str:
    payload = {
        **claims,
        "nonce": secrets.token_urlsafe(24),
        "exp": datetime.now(UTC) + timedelta(seconds=expires_in),
    }
    return str(jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm))


def _decode_state(token: str | None, expected_purpose: str) -> dict[str, Any]:
    if not token:
        raise HTTPException(status_code=400, detail="GitHub installation state is missing")
    try:
        claims = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except JWTError as error:
        raise HTTPException(status_code=400, detail="GitHub installation state is invalid or expired") from error
    if claims.get("purpose") != expected_purpose:
        raise HTTPException(status_code=400, detail="GitHub installation state is invalid")
    return dict(claims)


def _decode_oauth_state(token: str | None) -> dict[str, Any]:
    if not token:
        raise HTTPException(status_code=400, detail="GitHub OAuth state is missing")
    try:
        claims = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except JWTError as error:
        raise HTTPException(status_code=400, detail="GitHub OAuth state is invalid or expired") from error
    if claims.get("purpose") not in {"github_oauth", "github_signin"}:
        raise HTTPException(status_code=400, detail="GitHub OAuth state is invalid")
    return dict(claims)


def _oauth_is_sign_in(request: Request) -> bool:
    try:
        claims = jwt.decode(
            request.cookies.get(OAUTH_STATE_COOKIE) or "",
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
    except JWTError:
        return False
    return bool(claims.get("purpose") == "github_signin")


def _set_cookie(response: Response, name: str, value: str, max_age: int, path: str) -> None:
    response.set_cookie(
        name,
        value,
        max_age=max_age,
        httponly=True,
        secure=settings.environment == "production",
        samesite="none" if settings.environment == "production" else "lax",
        path=path,
    )


def _session_key(session_id: str) -> str:
    return f"codesense:github:session:{session_id}"


def _repository_settings_key(installation_id: int) -> str:
    return f"codesense:github:installation:{installation_id}:enabled-repositories"


async def _persist_github_account(
    user: dict[str, Any], installation_id: int | None = None
) -> dict[str, str | int | None]:
    async with async_session_factory() as db:
        account: dict[str, str | int | None] = await upsert_github_account(
            db, user, installation_id=installation_id
        )
        return account


async def _clear_installation_accounts(installation_id: int) -> None:
    async with async_session_factory() as db:
        await clear_github_installation(db, installation_id)


def _parse_oauth_tokens(token_data: Any) -> tuple[str, str | None, int | None, int]:
    if not isinstance(token_data, dict):
        raise HTTPException(status_code=502, detail="GitHub returned an invalid token response")
    access_token = token_data.get("access_token")
    refresh_token = token_data.get("refresh_token")
    expires_in = token_data.get("expires_in")
    refresh_expires_in = token_data.get("refresh_token_expires_in", SESSION_TTL)
    if not isinstance(access_token, str):
        raise HTTPException(status_code=502, detail="GitHub did not return a user access token")
    if expires_in is not None and (not isinstance(expires_in, int) or not isinstance(refresh_token, str)):
        raise HTTPException(status_code=502, detail="GitHub returned invalid expiring token details")
    if not isinstance(refresh_expires_in, int) or refresh_expires_in <= 0:
        raise HTTPException(status_code=502, detail="GitHub returned invalid refresh token expiration")
    return access_token, refresh_token, expires_in, refresh_expires_in


async def _exchange_oauth_code(code: str) -> tuple[str, str | None, int | None, int]:
    try:
        token_data = await github_service.exchange_oauth_code(code, settings.github_oauth_redirect_url)
    except httpx.HTTPStatusError as status_error:
        raise HTTPException(status_code=401, detail="GitHub authorization could not be completed") from status_error
    except httpx.RequestError as request_error:
        raise HTTPException(status_code=502, detail="GitHub authorization could not be completed") from request_error

    return _parse_oauth_tokens(token_data)


async def _get_github_identity(access_token: str) -> dict[str, Any]:
    try:
        user = await github_service.get_authenticated_user(access_token)
    except httpx.HTTPStatusError as status_error:
        raise HTTPException(status_code=401, detail="Could not verify your GitHub account") from status_error
    except (httpx.RequestError, TypeError) as request_error:
        raise HTTPException(status_code=502, detail="Could not verify your GitHub account") from request_error
    if (
        not isinstance(user, dict)
        or not isinstance(user.get("id"), int)
        or not isinstance(user.get("login"), str)
        or not isinstance(user.get("html_url"), str)
        or (user.get("name") is not None and not isinstance(user.get("name"), str))
        or (user.get("avatar_url") is not None and not isinstance(user.get("avatar_url"), str))
    ):
        raise HTTPException(status_code=502, detail="GitHub returned an invalid account response")
    return user


async def _get_verified_oauth_tokens(
    code: str,
    installation_id: int,
) -> tuple[str, str | None, int | None, int] | None:
    try:
        token_data = await github_service.exchange_oauth_code(code, settings.github_oauth_redirect_url)
    except httpx.HTTPStatusError as status_error:
        if status_error.response.status_code in (401, 403, 404):
            return None
        raise HTTPException(status_code=502, detail="GitHub authorization could not be completed") from status_error
    except httpx.RequestError as request_error:
        raise HTTPException(status_code=502, detail="GitHub authorization could not be completed") from request_error

    access_token, refresh_token, expires_in, refresh_expires_in = _parse_oauth_tokens(token_data)

    try:
        installation = await github_service.get_user_installation(installation_id, access_token)
    except httpx.HTTPStatusError as status_error:
        if status_error.response.status_code in (401, 403, 404):
            return None
        raise HTTPException(status_code=502, detail="GitHub authorization could not be completed") from status_error
    except (httpx.RequestError, ValidationError) as request_error:
        raise HTTPException(status_code=502, detail="GitHub authorization could not be completed") from request_error

    if installation.get("id") != installation_id:
        return None
    return access_token, refresh_token, expires_in, refresh_expires_in


@router.get("/install-url")
async def github_install_url(response: Response) -> dict[str, str]:
    """Create a short-lived CSRF state and return the GitHub App installation URL."""
    if not settings.github_app_slug:
        raise HTTPException(status_code=503, detail="GITHUB_APP_SLUG is not configured")

    state = _encode_state({"purpose": "github_install"}, INSTALL_STATE_TTL)
    _set_cookie(response, INSTALL_STATE_COOKIE, state, INSTALL_STATE_TTL, "/api/v1/github")
    return {
        "url": f"https://github.com/apps/{settings.github_app_slug}/installations/new?{urlencode({'state': state})}"
    }


@router.post("/oauth/start")
async def github_oauth_start(
    payload: OAuthStartRequest,
    request: Request,
    response: Response,
) -> dict[str, str]:
    """Start the GitHub App user authorization used to verify an installation."""
    if not settings.github_client_id or not settings.github_client_secret:
        raise HTTPException(status_code=503, detail="GitHub App OAuth credentials are not configured")
    _decode_state(request.cookies.get(INSTALL_STATE_COOKIE), "github_install")

    oauth_state = _encode_state(
        {"purpose": "github_oauth", "installation_id": payload.installation_id},
        INSTALL_STATE_TTL,
    )
    _set_cookie(response, OAUTH_STATE_COOKIE, oauth_state, INSTALL_STATE_TTL, "/api/v1/github/oauth")
    authorization_url = "https://github.com/login/oauth/authorize?" + urlencode(
        {
            "client_id": settings.github_client_id,
            "redirect_uri": settings.github_oauth_redirect_url,
            "state": oauth_state,
        }
    )
    return {"url": authorization_url}


@router.post("/auth/start")
async def github_auth_start(payload: GitHubSignInRequest, response: Response) -> dict[str, str]:
    """Start identity-only GitHub OAuth; repository permissions are not requested here."""
    if not settings.github_client_id or not settings.github_client_secret:
        raise HTTPException(status_code=503, detail="GitHub App OAuth credentials are not configured")
    oauth_state = _encode_state(
        {"purpose": "github_signin", "intent": payload.intent},
        INSTALL_STATE_TTL,
    )
    _set_cookie(response, OAUTH_STATE_COOKIE, oauth_state, INSTALL_STATE_TTL, "/api/v1/github/oauth")
    authorization_url = "https://github.com/login/oauth/authorize?" + urlencode(
        {
            "client_id": settings.github_client_id,
            "redirect_uri": settings.github_oauth_redirect_url,
            "state": oauth_state,
        }
    )
    return {"url": authorization_url}


def _session_data(
    account: dict[str, str | int | None],
    oauth_tokens: tuple[str, str | None, int | None, int],
    installation_id: int | None = None,
) -> dict[str, Any]:
    access_token, refresh_token, expires_in, refresh_expires_in = oauth_tokens
    now = int(datetime.now(UTC).timestamp())
    data: dict[str, Any] = {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "refresh_expires_at": now + refresh_expires_in if refresh_token else None,
        "user": {
            "id": account["id"],
            "login": account["login"],
            "name": account["name"],
            "avatar_url": account["avatar_url"],
            "html_url": account["html_url"],
        },
        "workspace": {
            "id": account["workspace_id"],
            "name": account["workspace_name"],
        },
    }
    if expires_in is not None:
        data["access_expires_at"] = now + expires_in
    if installation_id is not None:
        data["installation_id"] = installation_id
    return data


async def _store_session(
    request: Request,
    data: dict[str, Any],
    ttl: int,
    installation_id: int | None = None,
) -> str:
    redis = get_redis()
    previous_session_id = request.cookies.get(SESSION_COOKIE)
    if previous_session_id:
        await redis.delete(_session_key(previous_session_id))
    session_id = secrets.token_urlsafe(32)
    await redis.setex(_session_key(session_id), ttl, json.dumps(data))
    if installation_id is not None:
        session_index_key = f"codesense:github:installation:{installation_id}:sessions"
        await redis.sadd(session_index_key, session_id)
        await redis.expire(session_index_key, ttl)
    return session_id


def _session_redirect(
    frontend_url: str,
    destination: str,
    session_id: str,
    ttl: int,
    clear_install_state: bool = False,
) -> RedirectResponse:
    redirect = RedirectResponse(f"{frontend_url}{destination}", status_code=303)
    _set_cookie(redirect, SESSION_COOKIE, session_id, ttl, "/")
    redirect.delete_cookie(SESSION_COOKIE, path="/api/v1/github")
    redirect.delete_cookie(OAUTH_STATE_COOKIE, path="/api/v1/github/oauth")
    if clear_install_state:
        redirect.delete_cookie(INSTALL_STATE_COOKIE, path="/api/v1/github")
    return redirect


async def _complete_github_signin(code: str, request: Request, frontend_url: str) -> RedirectResponse:
    oauth_tokens = await _exchange_oauth_code(code)
    access_token, _, _, refresh_expires_in = oauth_tokens
    github_user = await _get_github_identity(access_token)
    account = await _persist_github_account(github_user)
    saved_installation = account.get("installation_id")
    installation_id: int | None = (
        saved_installation if isinstance(saved_installation, int) else None
    )
    if installation_id is None:
        try:
            installations = await github_service.list_user_installations(access_token)
            preferred = next(
                (
                    item
                    for item in installations
                    if isinstance(item.get("account"), dict)
                    and item["account"].get("id") == github_user["id"]
                ),
                installations[0] if installations else None,
            )
            first_id = preferred.get("id") if preferred else None
            if isinstance(first_id, int) and first_id > 0:
                installation_id = first_id
                account = await _persist_github_account(github_user, installation_id)
        except (httpx.HTTPError, TypeError, ValueError):
            installation_id = None
    ttl = min(SESSION_TTL, refresh_expires_in)
    session_id = await _store_session(
        request,
        _session_data(account, oauth_tokens, installation_id),
        ttl,
        installation_id,
    )
    return _session_redirect(frontend_url, "/dashboard", session_id, ttl)


async def _complete_github_installation(
    code: str,
    request: Request,
    frontend_url: str,
    oauth_claims: dict[str, Any],
) -> RedirectResponse:
    install_claims = _decode_state(request.cookies.get(INSTALL_STATE_COOKIE), "github_install")
    installation_id = oauth_claims.get("installation_id")
    if not isinstance(installation_id, int) or installation_id <= 0 or not install_claims.get("nonce"):
        raise HTTPException(status_code=400, detail="GitHub installation state is invalid")

    verified_tokens = await _get_verified_oauth_tokens(code, installation_id)
    if verified_tokens is None:
        return RedirectResponse(
            f"{frontend_url}/install?github_error=installation_not_authorized",
            status_code=303,
        )
    access_token, _, _, refresh_expires_in = verified_tokens
    github_user = await _get_github_identity(access_token)
    account = await _persist_github_account(github_user, installation_id)
    ttl = min(SESSION_TTL, refresh_expires_in)
    session_id = await _store_session(
        request,
        _session_data(
            account,
            verified_tokens,
            installation_id,
        ),
        ttl,
        installation_id,
    )
    return _session_redirect(frontend_url, "/install?github=connected", session_id, ttl, True)


@router.get("/oauth/callback")
async def github_oauth_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    """Finish identity-only sign-in or bind an account to an installed GitHub App."""
    frontend_url = settings.codesense_frontend_url.rstrip("/")
    if error or not code:
        destination = "/?auth_error=authorization_denied" if _oauth_is_sign_in(request) else "/install?github_error=authorization_denied"
        return RedirectResponse(f"{frontend_url}{destination}", status_code=303)

    oauth_cookie = request.cookies.get(OAUTH_STATE_COOKIE)
    oauth_claims = _decode_oauth_state(oauth_cookie)
    if not state or not hmac.compare_digest(state, oauth_cookie or ""):
        raise HTTPException(status_code=400, detail="GitHub OAuth state did not match")
    if oauth_claims.get("purpose") == "github_signin":
        return await _complete_github_signin(code, request, frontend_url)
    return await _complete_github_installation(code, request, frontend_url, oauth_claims)


@router.get("/auth/me")
async def github_auth_me(request: Request, response: Response) -> dict[str, Any]:
    """Return account and workspace identity without exposing OAuth tokens."""
    session = await get_github_session(request, response)
    user = session.get("user")
    workspace = session.get("workspace")
    if not isinstance(user, dict) or not isinstance(workspace, dict):
        raise HTTPException(status_code=401, detail="Sign in again to load your CodeSense account")
    return {
        "user": user,
        "workspace": workspace,
        "github_app_installed": isinstance(session.get("installation_id"), int),
    }


@router.post("/auth/logout")
async def github_auth_logout(request: Request, response: Response) -> dict[str, bool]:
    session_id = request.cookies.get(SESSION_COOKIE)
    if session_id:
        await get_redis().delete(_session_key(session_id))
    response.delete_cookie(SESSION_COOKIE, path="/")
    response.delete_cookie(SESSION_COOKIE, path="/api/v1/github")
    return {"logged_out": True}


async def get_github_session(request: Request, response: Response) -> dict[str, Any]:
    session_id = request.cookies.get(SESSION_COOKIE)
    if not session_id:
        raise HTTPException(status_code=401, detail="Connect your GitHub account to continue")

    redis = get_redis()
    raw_session = await redis.get(_session_key(session_id))
    if not raw_session:
        raise HTTPException(status_code=401, detail="Your GitHub session expired; reconnect to continue")
    session: dict[str, Any] = dict(json.loads(raw_session))
    now = int(datetime.now(UTC).timestamp())
    access_expires_at = session.get("access_expires_at")
    if isinstance(access_expires_at, int) and access_expires_at <= now + 60:
        if not session.get("refresh_token") or session.get("refresh_expires_at", 0) <= now:
            await redis.delete(_session_key(session_id))
            raise HTTPException(status_code=401, detail="Your GitHub authorization expired; reconnect to continue")
        try:
            refreshed = await github_service.refresh_user_token(session["refresh_token"])
            session["access_token"] = refreshed["access_token"]
            session["refresh_token"] = refreshed.get("refresh_token", session["refresh_token"])
            session["access_expires_at"] = now + int(refreshed.get("expires_in", 8 * 60 * 60))
            if refreshed.get("refresh_token_expires_in") is not None:
                session["refresh_expires_at"] = now + int(refreshed["refresh_token_expires_in"])
            ttl = min(SESSION_TTL, session["refresh_expires_at"] - now)
            await redis.setex(_session_key(session_id), ttl, json.dumps(session))
            installation_id = session.get("installation_id")
            if isinstance(installation_id, int):
                await redis.expire(
                    f"codesense:github:installation:{installation_id}:sessions",
                    ttl,
                )
            _set_cookie(response, SESSION_COOKIE, session_id, ttl, "/")
        except (httpx.HTTPError, ValueError, KeyError) as error:
            await redis.delete(_session_key(session_id))
            raise HTTPException(status_code=401, detail="GitHub authorization expired; reconnect to continue") from error
    return session


def _serialize_repository(
    repository: Repository, enabled: bool
) -> dict[str, str | bool | None]:
    return {
        "id": str(repository.id),
        "name": repository.name,
        "owner": repository.owner.get("login", ""),
        "description": repository.description,
        "defaultBranch": repository.default_branch,
        "visibility": "private" if repository.private else "public",
        "lastActivity": repository.updated_at.isoformat() if repository.updated_at else "",
        "automatedReviews": enabled,
        "reviewConfigStatus": "configured" if enabled else "not-configured",
        "url": repository.html_url,
    }


@router.get("/repositories")
async def github_repositories(request: Request, response: Response) -> dict[str, Any]:
    """Return repository metadata only after a GitHub App installation exists."""
    session = await get_github_session(request, response)
    installation_id = session.get("installation_id")
    if not isinstance(installation_id, int):
        return {"installation_id": None, "repositories": []}
    try:
        repositories = await github_service.get_user_installation_repositories(
            installation_id, session["access_token"]
        )
    except (httpx.HTTPError, ValidationError, ValueError, KeyError) as error:
        raise HTTPException(status_code=502, detail="Could not load repositories from GitHub") from error

    redis = get_redis()
    enabled_raw = await redis.get(_repository_settings_key(installation_id))
    enabled_ids = (
        {int(repository_id) for repository_id in json.loads(enabled_raw)}
        if enabled_raw is not None
        else {repository.id for repository in repositories}
    )
    return {
        "installation_id": installation_id,
        "repositories": [
            _serialize_repository(repository, repository.id in enabled_ids)
            for repository in repositories
        ],
    }


@router.put("/repositories")
async def set_github_repository_reviews(
    payload: RepositoryReviewSelection,
    request: Request,
    response: Response,
) -> dict[str, int]:
    """Persist which accessible repositories should trigger automated reviews."""
    session = await get_github_session(request, response)
    installation_id = session.get("installation_id")
    if not isinstance(installation_id, int):
        raise HTTPException(status_code=409, detail="Install the GitHub App before configuring repositories")
    try:
        repositories = await github_service.get_user_installation_repositories(
            installation_id, session["access_token"]
        )
    except (httpx.HTTPError, ValidationError, ValueError, KeyError) as error:
        raise HTTPException(status_code=502, detail="Could not verify repository access with GitHub") from error

    accessible_ids = {repository.id for repository in repositories}
    selected_ids = set(payload.repository_ids)
    if len(selected_ids) != len(payload.repository_ids) or not selected_ids.issubset(accessible_ids):
        raise HTTPException(status_code=400, detail="Selection includes a repository not accessible to this installation")

    redis = get_redis()
    await redis.set(
        _repository_settings_key(installation_id),
        json.dumps(sorted(selected_ids)),
        ex=SESSION_TTL,
    )
    return {"enabled_count": len(selected_ids)}


def _serialize_pull_request(
    repo_owner: str, repo_name: str, raw: dict[str, Any]
) -> dict[str, str | int | bool] | None:
    pr_id = raw.get("id")
    number = raw.get("number")
    title = raw.get("title")
    state = raw.get("state")
    html_url = raw.get("html_url")
    updated_at = raw.get("updated_at")
    raw_head = raw.get("head")
    raw_base = raw.get("base")
    raw_user = raw.get("user")
    head: dict[str, Any] = raw_head if isinstance(raw_head, dict) else {}
    base: dict[str, Any] = raw_base if isinstance(raw_base, dict) else {}
    user: dict[str, Any] = raw_user if isinstance(raw_user, dict) else {}
    if (
        not isinstance(pr_id, int)
        or not isinstance(number, int)
        or not isinstance(title, str)
        or not isinstance(state, str)
        or not isinstance(html_url, str)
        or not isinstance(updated_at, str)
    ):
        return None
    return {
        "id": str(pr_id),
        "number": number,
        "title": title,
        "state": state,
        "repoOwner": repo_owner,
        "repoName": repo_name,
        "author": str(user.get("login", "")),
        "branch": str(head.get("ref", "")),
        "baseBranch": str(base.get("ref", "")),
        "headSha": str(head.get("sha", "")),
        "draft": bool(raw.get("draft", False)),
        "updatedAt": updated_at,
        "url": html_url,
    }


@router.get("/pull-requests")
async def github_pull_requests(request: Request, response: Response) -> dict[str, Any]:
    """List open pull requests across enabled repositories for the current installation."""
    session = await get_github_session(request, response)
    installation_id = session.get("installation_id")
    if not isinstance(installation_id, int):
        return {"installation_id": None, "pull_requests": []}
    try:
        repositories = await github_service.get_user_installation_repositories(
            installation_id, session["access_token"]
        )
    except (httpx.HTTPError, ValidationError, ValueError, KeyError) as error:
        raise HTTPException(
            status_code=502, detail="Could not load repositories from GitHub"
        ) from error

    redis = get_redis()
    enabled_raw = await redis.get(_repository_settings_key(installation_id))
    enabled_ids = (
        {int(repository_id) for repository_id in json.loads(enabled_raw)}
        if enabled_raw is not None
        else {repository.id for repository in repositories}
    )

    pull_requests: list[dict[str, str | int | bool]] = []
    for repo in repositories:
        if repo.id not in enabled_ids:
            continue
        owner = repo.owner.get("login", "")
        if not owner:
            continue
        try:
            items = await github_service.list_pull_requests(
                owner, repo.name, session["access_token"]
            )
        except (httpx.HTTPError, ValueError):
            continue
        for item in items:
            serialized = _serialize_pull_request(owner, repo.name, item)
            if serialized is not None:
                pull_requests.append(serialized)

    pull_requests.sort(key=lambda pr: str(pr["updatedAt"]), reverse=True)
    return {"installation_id": installation_id, "pull_requests": pull_requests}


@router.post("/webhook")
async def github_webhook(
    request: Request,
    x_github_event: str | None = Header(None, alias="X-GitHub-Event"),
    x_hub_signature_256: str | None = Header(None, alias="X-Hub-Signature-256"),
    x_github_delivery: str | None = Header(None, alias="X-GitHub-Delivery"),
) -> dict[str, str]:
    """Handle GitHub webhook events."""
    # Verify signature
    body = await request.body()

    if x_hub_signature_256 is None:
        raise HTTPException(status_code=401, detail="Missing X-Hub-Signature-256 header")

    if not verify_signature(body, x_hub_signature_256, settings.github_webhook_secret):
        raise HTTPException(status_code=401, detail="Invalid signature")

    # Parse payload
    try:
        payload = WebhookPayload.model_validate_json(body)
    except ValidationError as error:
        raise HTTPException(status_code=400, detail=f"Invalid payload: {error!s}") from error

    # Handle pull_request events
    if x_github_event == "pull_request":
        await handle_pull_request_event(payload)
    elif x_github_event == "check_run":
        await handle_check_run_event(payload)
    elif x_github_event == "installation":
        await handle_installation_event(payload)
    elif x_github_event == "installation_repositories":
        await handle_installation_repositories_event(payload)

    return {"status": "ok"}


async def handle_pull_request_event(payload: WebhookPayload) -> None:
    """Handle pull request events (opened, synchronize, reopened)."""
    if not payload.pull_request or not payload.repository:
        return

    action = payload.action
    if action not in ("opened", "synchronize", "reopened"):
        return

    pr = payload.pull_request
    repo = payload.repository
    installation = payload.installation

    if not installation or not repo:
        return

    installation_id = installation.id
    redis = get_redis()
    enabled_raw = await redis.get(_repository_settings_key(installation_id))
    if enabled_raw is not None and repo.id not in {
        int(repository_id) for repository_id in json.loads(enabled_raw)
    }:
        return

    if pr.draft:
        prefs_raw = await redis.get(f"codesense:github:installation:{installation_id}:preferences")
        auto_review_drafts = bool(json.loads(prefs_raw).get("auto_review_drafts", False)) if prefs_raw else False
        if not auto_review_drafts:
            return

    # Create a check run for the review
    check_run = await github_service.create_check_run(
        installation_id=installation_id,
        repo_owner=repo.owner.get("login", ""),
        repo_name=repo.name,
        check_run=CheckRun(
            name="CodeSense AI Review",
            head_sha=pr.head["sha"],
            status="in_progress",
            started_at=pr.updated_at,
            output=CheckRunOutput(
                title="AI Code Review",
                summary="Analyzing code changes...",
                text="CodeSense is reviewing your changes.",
            ),
        ),
    )
    check_run_id = check_run.get("id")
    if not isinstance(check_run_id, int):
        raise HTTPException(status_code=502, detail="GitHub returned an invalid review check run")

    # Trigger AI review asynchronously (Celery task)
    celery_app.send_task(
        "worker_review.tasks.review_pull_request",
        args=[
            {
                "installation_id": installation_id,
                "pr_number": pr.number,
                "repo_owner": repo.owner.get("login", ""),
                "repo_name": repo.name,
                "check_run_id": check_run_id,
                "head_sha": pr.head["sha"],
            }
        ],
        kwargs={},
    )


async def handle_check_run_event(payload: WebhookPayload) -> None:
    """Handle check_run events (rerequested)."""
    if (
        payload.action != "rerequested"
        or not payload.check_run
        or not payload.repository
        or not payload.installation
    ):
        return

    head_sha = payload.check_run.get("head_sha")
    pull_requests = payload.check_run.get("pull_requests") or []
    pr_number = (
        pull_requests[0].get("number")
        if pull_requests and isinstance(pull_requests[0], dict)
        else None
    )
    if not isinstance(head_sha, str) or not isinstance(pr_number, int):
        return

    installation_id = payload.installation.id
    repo = payload.repository
    redis = get_redis()
    enabled_raw = await redis.get(_repository_settings_key(installation_id))
    if enabled_raw is not None and repo.id not in {
        int(repository_id) for repository_id in json.loads(enabled_raw)
    }:
        return

    check_run = await github_service.create_check_run(
        installation_id=installation_id,
        repo_owner=repo.owner.get("login", ""),
        repo_name=repo.name,
        check_run=CheckRun(
            name="CodeSense AI Review",
            head_sha=head_sha,
            status="in_progress",
            output=CheckRunOutput(
                title="AI Code Review",
                summary="Re-running code review...",
                text="CodeSense is re-reviewing your changes.",
            ),
        ),
    )
    check_run_id = check_run.get("id")
    if not isinstance(check_run_id, int):
        raise HTTPException(status_code=502, detail="GitHub returned an invalid review check run")

    celery_app.send_task(
        "worker_review.tasks.review_pull_request",
        args=[
            {
                "installation_id": installation_id,
                "pr_number": pr_number,
                "repo_owner": repo.owner.get("login", ""),
                "repo_name": repo.name,
                "check_run_id": check_run_id,
                "head_sha": head_sha,
            }
        ],
        kwargs={},
    )


async def handle_installation_event(payload: WebhookPayload) -> None:
    """Handle installation events (created, deleted)."""
    if payload.action != "deleted" or not payload.installation:
        return

    installation_id = payload.installation.id
    redis = get_redis()
    settings_key = _repository_settings_key(installation_id)
    session_index_key = f"codesense:github:installation:{installation_id}:sessions"
    session_ids = await redis.smembers(session_index_key)
    if session_ids:
        await redis.delete(
            *[
                _session_key(sid.decode() if isinstance(sid, bytes) else sid)
                for sid in session_ids
            ]
        )
    await redis.delete(settings_key, session_index_key)
    await _clear_installation_accounts(installation_id)


async def handle_installation_repositories_event(payload: WebhookPayload) -> None:
    """Handle installation_repositories events (added, removed)."""
    if not payload.installation:
        return

    key = _repository_settings_key(payload.installation.id)
    redis = get_redis()
    enabled_raw = await redis.get(key)
    if enabled_raw is None:
        return

    enabled_ids = {int(repository_id) for repository_id in json.loads(enabled_raw)}
    if payload.action == "removed":
        enabled_ids.difference_update(repository.id for repository in payload.repositories_removed)
        await redis.set(key, json.dumps(sorted(enabled_ids)), ex=SESSION_TTL)
