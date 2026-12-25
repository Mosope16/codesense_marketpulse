# apps/codesense-api-gateway/app/github/service.py
import time
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import jwt
from portfolio_shared.config import settings

from app.github.models import CheckRun, Installation, PullRequest, Repository


@dataclass
class ReviewCommentParams:
    """Parameters for posting a review comment."""
    installation_id: int
    repo_owner: str
    repo_name: str
    pr_number: int
    body: str
    commit_id: str
    path: str
    line: int
    side: str = "RIGHT"


@dataclass
class CreateReviewParams:
    """Parameters for creating a pull request review."""
    installation_id: int
    repo_owner: str
    repo_name: str
    pr_number: int
    commit_id: str
    comments: list[dict[str, Any]]
    event: str = "COMMENT"
    body: str = ""


class GitHubService:
    """GitHub App service for API interactions."""

    REPOSITORIES_PER_PAGE = 100

    def __init__(self) -> None:
        self.app_id = settings.github_app_id
        self.private_key = settings.github_private_key
        self.client_id = settings.github_client_id
        self.client_secret = settings.github_client_secret
        self._installation_token_cache: dict[int, tuple[str, datetime]] = {}

    def _generate_jwt(self) -> str:
        """Generate a JWT for GitHub App authentication."""
        if not self.app_id or not self.private_key:
            raise ValueError("GitHub App ID and private key must be configured")

        now = int(time.time())
        payload = {
            "iat": now - 60,  # Issued 60 seconds ago (clock skew buffer)
            "exp": now + 600,  # Expires in 10 minutes
            "iss": str(self.app_id),
        }
        return jwt.encode(payload, self.private_key, algorithm="RS256")

    async def _get_installation_token(self, installation_id: int) -> str:
        """Get an installation access token, using cache if valid."""
        # Check cache
        if installation_id in self._installation_token_cache:
            token, expires_at = self._installation_token_cache[installation_id]
            if datetime.now(UTC) < expires_at - timedelta(seconds=60):
                return token

        # Generate new token
        jwt_token = self._generate_jwt()
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"https://api.github.com/app/installations/{installation_id}/access_tokens",
                headers={
                    "Authorization": f"Bearer {jwt_token}",
                    "Accept": "application/vnd.github+json",
                },
            )
            response.raise_for_status()
            data = response.json()
            token = data["token"]
            expires_at = datetime.fromisoformat(data["expires_at"].replace("Z", "+00:00"))
            self._installation_token_cache[installation_id] = (token, expires_at)
            return token

    async def get_installation(self, installation_id: int) -> Installation:
        """Get installation details."""
        token = self._generate_jwt()
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"https://api.github.com/app/installations/{installation_id}",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                },
            )
            response.raise_for_status()
            return Installation(**response.json())

    async def get_repositories(self, installation_id: int) -> list[Repository]:
        """Get repositories accessible to the installation."""
        token = await self._get_installation_token(installation_id)
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://api.github.com/installation/repositories",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                },
            )
            response.raise_for_status()
            data = response.json()
            return [Repository(**repo) for repo in data.get("repositories", [])]

    async def exchange_oauth_code(self, code: str, redirect_uri: str) -> dict[str, Any]:
        """Exchange a GitHub App OAuth authorization code for a user token."""
        if not self.client_id or not self.client_secret:
            raise ValueError("GitHub App OAuth credentials are not configured")

        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.post(
                "https://github.com/login/oauth/access_token",
                headers={"Accept": "application/json"},
                json={
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                    "code": code,
                    "redirect_uri": redirect_uri,
                },
            )
            response.raise_for_status()
            return response.json()

    async def refresh_user_token(self, refresh_token: str) -> dict[str, Any]:
        """Refresh an expiring GitHub App user access token."""
        if not self.client_id or not self.client_secret:
            raise ValueError("GitHub App OAuth credentials are not configured")

        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.post(
                "https://github.com/login/oauth/access_token",
                headers={"Accept": "application/json"},
                json={
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                    "grant_type": "refresh_token",
                    "refresh_token": refresh_token,
                },
            )
            response.raise_for_status()
            return response.json()

    async def get_user_installation(
        self, installation_id: int, access_token: str
    ) -> dict[str, Any]:
        """Verify that the authenticated GitHub user can access this installation."""
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get(
                "https://api.github.com/user/installations",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Accept": "application/vnd.github+json",
                },
            )
            response.raise_for_status()
            installations = response.json().get("installations", [])
            return next(
                (installation for installation in installations if installation.get("id") == installation_id),
                {},
            )

    async def get_authenticated_user(self, access_token: str) -> dict[str, Any]:
        """Fetch the authenticated user's public profile without requesting repository scopes."""
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get(
                "https://api.github.com/user",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Accept": "application/vnd.github+json",
                },
            )
            response.raise_for_status()
            payload: object = response.json()
            if not isinstance(payload, dict):
                raise TypeError("GitHub returned an invalid user profile")
            return {str(key): value for key, value in payload.items()}

    async def get_user_installation_repositories(
        self, installation_id: int, access_token: str
    ) -> list[Repository]:
        """List repositories in an installation visible to the authenticated user."""
        repositories: list[Repository] = []
        async with httpx.AsyncClient(timeout=15) as client:
            page = 1
            while True:
                response = await client.get(
                    f"https://api.github.com/user/installations/{installation_id}/repositories",
                    headers={
                        "Authorization": f"Bearer {access_token}",
                        "Accept": "application/vnd.github+json",
                    },
                    params={"per_page": self.REPOSITORIES_PER_PAGE, "page": page},
                )
                response.raise_for_status()
                page_repositories = response.json().get("repositories", [])
                repositories.extend(Repository(**repo) for repo in page_repositories)
                if len(page_repositories) < self.REPOSITORIES_PER_PAGE:
                    return repositories
                page += 1

    async def get_pull_request(
        self, installation_id: int, repo_owner: str, repo_name: str, pr_number: int
    ) -> PullRequest:
        """Get pull request details."""
        token = await self._get_installation_token(installation_id)
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"https://api.github.com/repos/{repo_owner}/{repo_name}/pulls/{pr_number}",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                },
            )
            response.raise_for_status()
            return PullRequest(**response.json())

    async def get_pull_request_diff(
        self, installation_id: int, repo_owner: str, repo_name: str, pr_number: int
    ) -> str:
        """Get pull request diff in unified format."""
        token = await self._get_installation_token(installation_id)
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"https://api.github.com/repos/{repo_owner}/{repo_name}/pulls/{pr_number}",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github.v3.diff",
                },
            )
            response.raise_for_status()
            return response.text

    async def create_check_run(
        self,
        installation_id: int,
        repo_owner: str,
        repo_name: str,
        check_run: CheckRun,
    ) -> dict[str, Any]:
        """Create a check run."""
        token = await self._get_installation_token(installation_id)
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"https://api.github.com/repos/{repo_owner}/{repo_name}/check-runs",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                },
                json=check_run.model_dump(exclude_none=True),
            )
            response.raise_for_status()
            return response.json()

    async def update_check_run(
        self,
        installation_id: int,
        repo_owner: str,
        repo_name: str,
        check_run_id: int,
        check_run: CheckRun,
    ) -> dict[str, Any]:
        """Update a check run."""
        token = await self._get_installation_token(installation_id)
        async with httpx.AsyncClient() as client:
            response = await client.patch(
                f"https://api.github.com/repos/{repo_owner}/{repo_name}/check-runs/{check_run_id}",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                },
                json=check_run.model_dump(exclude_none=True),
            )
            response.raise_for_status()
            return response.json()

    async def post_review_comment(self, params: ReviewCommentParams) -> dict[str, Any]:
        """Post a review comment on a pull request."""
        token = await self._get_installation_token(params.installation_id)
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"https://api.github.com/repos/{params.repo_owner}/{params.repo_name}/pulls/{params.pr_number}/comments",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                },
                json={
                    "body": params.body,
                    "commit_id": params.commit_id,
                    "path": params.path,
                    "line": params.line,
                    "side": params.side,
                },
            )
            response.raise_for_status()
            return response.json()

    async def create_review(self, params: CreateReviewParams) -> dict[str, Any]:
        """Create a pull request review with multiple comments."""
        token = await self._get_installation_token(params.installation_id)
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"https://api.github.com/repos/{params.repo_owner}/{params.repo_name}/pulls/{params.pr_number}/reviews",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                },
                json={
                    "commit_id": params.commit_id,
                    "body": params.body,
                    "event": params.event,
                    "comments": params.comments,
                },
            )
            response.raise_for_status()
            return response.json()
