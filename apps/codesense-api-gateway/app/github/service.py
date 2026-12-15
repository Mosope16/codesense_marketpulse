# apps/codesense-api-gateway/app/github/service.py
import jwt
import time
import httpx
from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta

from portfolio_shared.config import settings
from app.github.models import Installation, PullRequest, Repository, CheckRun, CheckRunOutput


class GitHubService:
    """GitHub App service for API interactions."""

    def __init__(self):
        self.app_id = settings.github_app_id
        self.private_key = settings.github_private_key
        self.client_id = settings.github_client_id
        self.client_secret = settings.github_client_secret
        self._installation_token_cache: Dict[int, tuple[str, datetime]] = {}

    def _generate_jwt(self) -> str:
        """Generate a JWT for GitHub App authentication."""
        if not self.app_id or not self.private_key:
            raise ValueError("GitHub App ID and private key must be configured")

        now = int(time.time())
        payload = {
            "iat": now - 60,  # Issued 60 seconds ago (clock skew buffer)
            "exp": now + 600,  # Expires in 10 minutes
            "iss": self.app_id,
        }
        return jwt.encode(payload, self.private_key, algorithm="RS256")

    async def _get_installation_token(self, installation_id: int) -> str:
        """Get an installation access token, using cache if valid."""
        # Check cache
        if installation_id in self._installation_token_cache:
            token, expires_at = self._installation_token_cache[installation_id]
            if datetime.utcnow() < expires_at - timedelta(seconds=60):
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
        token = await self._get_installation_token(installation_id)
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

    async def get_repositories(self, installation_id: int) -> List[Repository]:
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
    ) -> Dict[str, Any]:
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
    ) -> Dict[str, Any]:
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

    async def post_review_comment(
        self,
        installation_id: int,
        repo_owner: str,
        repo_name: str,
        pr_number: int,
        body: str,
        commit_id: str,
        path: str,
        line: int,
        side: str = "RIGHT",
    ) -> Dict[str, Any]:
        """Post a review comment on a pull request."""
        token = await self._get_installation_token(installation_id)
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"https://api.github.com/repos/{repo_owner}/{repo_name}/pulls/{pr_number}/comments",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                },
                json={
                    "body": body,
                    "commit_id": commit_id,
                    "path": path,
                    "line": line,
                    "side": side,
                },
            )
            response.raise_for_status()
            return response.json()

    async def create_review(
        self,
        installation_id: int,
        repo_owner: str,
        repo_name: str,
        pr_number: int,
        commit_id: str,
        comments: List[Dict[str, Any]],
        event: str = "COMMENT",
        body: str = "",
    ) -> Dict[str, Any]:
        """Create a pull request review with multiple comments."""
        token = await self._get_installation_token(installation_id)
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"https://api.github.com/repos/{repo_owner}/{repo_name}/pulls/{pr_number}/reviews",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                },
                json={
                    "commit_id": commit_id,
                    "body": body,
                    "event": event,
                    "comments": comments,
                },
            )
            response.raise_for_status()
            return response.json()