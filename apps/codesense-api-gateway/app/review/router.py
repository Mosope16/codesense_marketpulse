# apps/codesense-api-gateway/app/review/router.py
"""Review API router - REST endpoints for code reviews."""
import json
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from jose import jwt
from portfolio_shared.config import settings
from portfolio_shared.database import get_db
from portfolio_shared.redis import get_redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.github.router import get_github_session
from app.review.crypto import encrypt_secret
from app.review.models import (
    CommentCreate,
    CommentResponse,
    CommentUpdate,
    InstallationLLMKey,
    LLMKeyStatus,
    LLMKeyUpdate,
    ReviewCreate,
    ReviewResponse,
    RuleSetCreate,
    RuleSetResponse,
    RuleSetUpdate,
    WorkspacePreferences,
)
from app.review.service import ReviewService

router = APIRouter(tags=["reviews"])


async def _get_review_service(db: AsyncSession = Depends(get_db)) -> ReviewService:  # noqa: B008
    """Get a ReviewService instance for the request."""
    return ReviewService(db)


def _require_installation_id(session: dict[str, Any]) -> int:
    installation_id = session.get("installation_id")
    if not isinstance(installation_id, int):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Install the GitHub App before accessing reviews",
        )
    return installation_id


ReviewServiceDep = Depends(_get_review_service)
SessionDep = Depends(get_github_session)


@router.post(
    "/repos/{owner}/{repo}/prs/{pr_number}/review",
    response_model=ReviewResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Trigger a code review for a pull request",
)
async def trigger_review(  # noqa: PLR0913, PLR0917
    owner: str,
    repo: str,
    pr_number: int,
    review_data: ReviewCreate,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> ReviewResponse:
    """Trigger an AI-powered code review for a pull request."""
    installation_id = _require_installation_id(session)
    if review_data.installation_id != installation_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this GitHub installation",
        )
    if (
        review_data.repo_owner != owner
        or review_data.repo_name != repo
        or review_data.pr_number != pr_number
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Review data must match path parameters",
        )

    return await service.create_review(review_data)


# Ruleset endpoints (must precede /reviews/{review_id} so "rulesets" is not parsed as a review_id)
@router.post(
    "/reviews/rulesets",
    response_model=RuleSetResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a review ruleset",
)
async def create_ruleset(
    ruleset_data: RuleSetCreate,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> RuleSetResponse:
    """Create a new review ruleset."""
    installation_id = _require_installation_id(session)
    return await service.create_ruleset(ruleset_data, installation_id=installation_id)


@router.get(
    "/reviews/rulesets",
    response_model=list[RuleSetResponse],
    summary="List all rulesets",
)
async def list_rulesets(
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> list[RuleSetResponse]:
    """List all review rulesets."""
    installation_id = _require_installation_id(session)
    return await service.list_rulesets(installation_id=installation_id)


@router.get(
    "/reviews/rulesets/default",
    response_model=RuleSetResponse,
    summary="Get the default ruleset",
)
async def get_default_ruleset(
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> RuleSetResponse:
    """Get the default review ruleset."""
    installation_id = _require_installation_id(session)
    ruleset = await service.get_default_ruleset(installation_id=installation_id)
    if not ruleset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No default ruleset found",
        )
    return ruleset


@router.get(
    "/reviews/rulesets/{ruleset_id}",
    response_model=RuleSetResponse,
    summary="Get a ruleset by ID",
)
async def get_ruleset(
    ruleset_id: str,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> RuleSetResponse:
    """Get a ruleset by its ID."""
    installation_id = _require_installation_id(session)
    ruleset = await service.get_ruleset(ruleset_id, installation_id=installation_id)
    if not ruleset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ruleset not found",
        )
    return ruleset


@router.patch(
    "/reviews/rulesets/{ruleset_id}",
    response_model=RuleSetResponse,
    summary="Update a ruleset",
)
async def update_ruleset(
    ruleset_id: str,
    ruleset_data: RuleSetUpdate,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> RuleSetResponse:
    """Update a review ruleset."""
    installation_id = _require_installation_id(session)
    ruleset = await service.update_ruleset(
        ruleset_id, ruleset_data, installation_id=installation_id
    )
    if not ruleset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ruleset not found",
        )
    return ruleset


@router.delete(
    "/reviews/rulesets/{ruleset_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a ruleset",
)
async def delete_ruleset(
    ruleset_id: str,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> None:
    """Delete a review ruleset."""
    installation_id = _require_installation_id(session)
    deleted = await service.delete_ruleset(ruleset_id, installation_id=installation_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ruleset not found",
        )


@router.get(
    "/reviews/analytics",
    summary="Get review analytics for the current installation",
)
async def get_review_analytics(
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> dict[str, Any]:
    """Return aggregated review analytics for the authenticated installation."""
    installation_id = _require_installation_id(session)
    return await service.get_analytics(installation_id=installation_id)


def _preferences_key(installation_id: int) -> str:
    return f"codesense:github:installation:{installation_id}:preferences"


@router.get(
    "/settings",
    response_model=WorkspacePreferences,
    summary="Get workspace review and notification preferences",
)
async def get_workspace_settings(
    session: dict[str, Any] = SessionDep,
) -> WorkspacePreferences:
    """Return persisted preferences for the current GitHub App installation."""
    installation_id = _require_installation_id(session)
    raw = await get_redis().get(_preferences_key(installation_id))
    if not raw:
        return WorkspacePreferences()
    return WorkspacePreferences.model_validate(json.loads(raw))


@router.put(
    "/settings",
    response_model=WorkspacePreferences,
    summary="Update workspace review and notification preferences",
)
async def update_workspace_settings(
    preferences: WorkspacePreferences,
    session: dict[str, Any] = SessionDep,
) -> WorkspacePreferences:
    """Save preferences for the current GitHub App installation."""
    installation_id = _require_installation_id(session)
    await get_redis().set(
        _preferences_key(installation_id),
        preferences.model_dump_json(),
    )
    return preferences


@router.get(
    "/settings/llm-key",
    response_model=LLMKeyStatus,
    summary="Get masked BYOK LLM key status for the current installation",
)
async def get_llm_key_status(
    db: AsyncSession = Depends(get_db),  # noqa: B008
    session: dict[str, Any] = SessionDep,
) -> LLMKeyStatus:
    installation_id = _require_installation_id(session)
    record = (
        await db.execute(
            select(InstallationLLMKey).where(
                InstallationLLMKey.installation_id == installation_id
            )
        )
    ).scalar_one_or_none()
    if not record:
        return LLMKeyStatus(configured=False)
    return LLMKeyStatus(configured=True, provider=record.provider, last4=record.key_last4)


@router.put(
    "/settings/llm-key",
    response_model=LLMKeyStatus,
    summary="Save or rotate an encrypted BYOK LLM key for the current installation",
)
async def save_llm_key(
    payload: LLMKeyUpdate,
    db: AsyncSession = Depends(get_db),  # noqa: B008
    session: dict[str, Any] = SessionDep,
) -> LLMKeyStatus:
    installation_id = _require_installation_id(session)
    cleaned_key = payload.api_key.strip()
    if len(cleaned_key) < 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="API key is too short",
        )
    encrypted = encrypt_secret(cleaned_key)
    last4 = cleaned_key[-4:]
    record = (
        await db.execute(
            select(InstallationLLMKey).where(
                InstallationLLMKey.installation_id == installation_id
            )
        )
    ).scalar_one_or_none()
    if record:
        record.provider = payload.provider
        record.encrypted_key = encrypted
        record.key_last4 = last4
    else:
        db.add(
            InstallationLLMKey(
                installation_id=installation_id,
                provider=payload.provider,
                encrypted_key=encrypted,
                key_last4=last4,
            )
        )
    await db.commit()
    return LLMKeyStatus(configured=True, provider=payload.provider, last4=last4)


@router.delete(
    "/settings/llm-key",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove the BYOK LLM key for the current installation",
)
async def delete_llm_key(
    db: AsyncSession = Depends(get_db),  # noqa: B008
    session: dict[str, Any] = SessionDep,
) -> None:
    installation_id = _require_installation_id(session)
    record = (
        await db.execute(
            select(InstallationLLMKey).where(
                InstallationLLMKey.installation_id == installation_id
            )
        )
    ).scalar_one_or_none()
    if record:
        await db.delete(record)
        await db.commit()


@router.get(
    "/reviews",
    response_model=list[ReviewResponse],
    summary="List recent reviews for the current installation",
)
async def list_installation_reviews(
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> list[ReviewResponse]:
    """List recent code reviews for the authenticated GitHub App installation."""
    installation_id = _require_installation_id(session)
    return await service.list_installation_reviews(installation_id=installation_id)


@router.get(
    "/reviews/{review_id}",
    response_model=ReviewResponse,
    summary="Get a review by ID",
)
async def get_review(
    review_id: str,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> ReviewResponse:
    """Get a review by its ID."""
    installation_id = _require_installation_id(session)
    review = await service.get_review(review_id, installation_id=installation_id)
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review not found",
        )
    return review


@router.get(
    "/repos/{owner}/{repo}/prs/{pr_number}/reviews",
    response_model=list[ReviewResponse],
    summary="List reviews for a pull request",
)
async def list_reviews(
    owner: str,
    repo: str,
    pr_number: int,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> list[ReviewResponse]:
    """List all reviews for a specific pull request."""
    installation_id = _require_installation_id(session)
    return await service.list_reviews(
        owner, repo, pr_number, installation_id=installation_id
    )


@router.get(
    "/reviews/{review_id}/ws-token",
    summary="Issue a short-lived WebSocket token for a review",
)
async def get_review_ws_token(
    review_id: str,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> dict[str, str]:
    """Issue a short-lived JWT allowing WebSocket subscription to a review."""
    installation_id = _require_installation_id(session)
    review = await service.get_review(review_id, installation_id=installation_id)
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review not found",
        )
    token = jwt.encode(
        {
            "review_id": review_id,
            "installation_id": installation_id,
            "exp": datetime.now(UTC) + timedelta(minutes=5),
        },
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    return {"token": token}


@router.get(
    "/reviews/{review_id}/diff",
    summary="Get the unified diff for a review's pull request",
)
async def get_review_diff(
    review_id: str,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> dict[str, str]:
    """Fetch the pull request diff from GitHub for a review."""
    installation_id = _require_installation_id(session)
    review = await service.get_review(review_id, installation_id=installation_id)
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review not found",
        )
    try:
        diff_text = await service.github_service.get_pull_request_diff(
            installation_id=installation_id,
            repo_owner=review.repo_owner,
            repo_name=review.repo_name,
            pr_number=review.pr_number,
        )
    except httpx.HTTPError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not load pull request diff from GitHub",
        ) from error
    return {"diff": diff_text}


@router.get(
    "/reviews/{review_id}/comments",
    response_model=list[CommentResponse],
    summary="Get all comments for a review",
)
async def get_review_comments(
    review_id: str,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> list[CommentResponse]:
    """Get all comments for a review, including threaded replies."""
    installation_id = _require_installation_id(session)
    return await service.get_comments(review_id, installation_id=installation_id)


@router.post(
    "/reviews/{review_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a comment on a review",
)
async def create_comment(
    review_id: str,
    comment_data: CommentCreate,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> CommentResponse:
    """Create a new comment on a review."""
    installation_id = _require_installation_id(session)
    user = session.get("user")
    author = (
        user["login"]
        if isinstance(user, dict) and isinstance(user.get("login"), str)
        else "codesense"
    )
    comment = await service.create_comment(
        review_id, comment_data, author=author, installation_id=installation_id
    )
    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review not found",
        )
    return comment


@router.patch(
    "/comments/{comment_id}",
    response_model=CommentResponse,
    summary="Update a comment",
)
async def update_comment(
    comment_id: str,
    comment_data: CommentUpdate,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> CommentResponse:
    """Update a comment."""
    installation_id = _require_installation_id(session)
    comment = await service.update_comment(
        comment_id, comment_data, installation_id=installation_id
    )
    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found",
        )
    return comment


@router.delete(
    "/comments/{comment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a comment",
)
async def delete_comment(
    comment_id: str,
    service: ReviewService = ReviewServiceDep,
    session: dict[str, Any] = SessionDep,
) -> None:
    """Delete a comment."""
    installation_id = _require_installation_id(session)
    deleted = await service.delete_comment(comment_id, installation_id=installation_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found",
        )
