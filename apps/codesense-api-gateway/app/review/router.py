# apps/codesense-api-gateway/app/review/router.py
"""Review API router - REST endpoints for code reviews."""
from fastapi import APIRouter, Depends, HTTPException, status
from portfolio_shared.database import get_db
from sqlalchemy.ext.asyncio import AsyncSession

from app.review.models import (
    CommentCreate,
    CommentResponse,
    CommentUpdate,
    ReviewCreate,
    ReviewResponse,
    RuleSetCreate,
    RuleSetResponse,
)
from app.review.service import ReviewService

router = APIRouter(tags=["reviews"])


async def _get_review_service(db: AsyncSession = Depends(get_db)) -> ReviewService:  # noqa: B008
    """Get a ReviewService instance for the request."""
    return ReviewService(db)


ReviewServiceDep = Depends(_get_review_service)


@router.post(
    "/repos/{owner}/{repo}/prs/{pr_number}/review",
    response_model=ReviewResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Trigger a code review for a pull request"
)
async def trigger_review(
    owner: str,
    repo: str,
    pr_number: int,
    review_data: ReviewCreate,
    service: ReviewService = ReviewServiceDep,
):
    """Trigger an AI-powered code review for a pull request."""
    # Ensure the review data matches the path parameters
    if review_data.repo_owner != owner or review_data.repo_name != repo or review_data.pr_number != pr_number:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Review data must match path parameters"
        )

    return await service.create_review(review_data)


@router.get(
    "/reviews/{review_id}",
    response_model=ReviewResponse,
    summary="Get a review by ID"
)
async def get_review(
    review_id: str,
    service: ReviewService = ReviewServiceDep,
):
    """Get a review by its ID."""
    review = await service.get_review(review_id)
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review not found"
        )
    return review


@router.get(
    "/repos/{owner}/{repo}/prs/{pr_number}/reviews",
    response_model=list[ReviewResponse],
    summary="List reviews for a pull request"
)
async def list_reviews(
    owner: str,
    repo: str,
    pr_number: int,
    service: ReviewService = ReviewServiceDep,
):
    """List all reviews for a specific pull request."""
    return await service.list_reviews(owner, repo, pr_number)


@router.get(
    "/reviews/{review_id}/comments",
    response_model=list[CommentResponse],
    summary="Get all comments for a review"
)
async def get_review_comments(
    review_id: str,
    service: ReviewService = ReviewServiceDep,
):
    """Get all comments for a review, including threaded replies."""
    return await service.get_comments(review_id)


@router.post(
    "/reviews/{review_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a comment on a review"
)
async def create_comment(
    review_id: str,
    comment_data: CommentCreate,
    service: ReviewService = ReviewServiceDep,
):
    """Create a new comment on a review."""
    comment = await service.create_comment(review_id, comment_data)
    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review not found"
        )
    return comment


@router.patch(
    "/comments/{comment_id}",
    response_model=CommentResponse,
    summary="Update a comment"
)
async def update_comment(
    comment_id: str,
    comment_data: CommentUpdate,
    service: ReviewService = ReviewServiceDep,
):
    """Update a comment."""
    comment = await service.update_comment(comment_id, comment_data)
    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found"
        )
    return comment


@router.delete(
    "/comments/{comment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a comment"
)
async def delete_comment(
    comment_id: str,
    service: ReviewService = ReviewServiceDep,
):
    """Delete a comment."""
    deleted = await service.delete_comment(comment_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found"
        )


# Ruleset endpoints
@router.post(
    "/reviews/rulesets",
    response_model=RuleSetResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a review ruleset"
)
async def create_ruleset(
    ruleset_data: RuleSetCreate,
    service: ReviewService = ReviewServiceDep,
):
    """Create a new review ruleset."""
    return await service.create_ruleset(ruleset_data)


@router.get(
    "/reviews/rulesets",
    response_model=list[RuleSetResponse],
    summary="List all rulesets"
)
async def list_rulesets(
    service: ReviewService = ReviewServiceDep,
):
    """List all review rulesets."""
    return await service.list_rulesets()


@router.get(
    "/reviews/rulesets/default",
    response_model=RuleSetResponse,
    summary="Get the default ruleset"
)
async def get_default_ruleset(
    service: ReviewService = ReviewServiceDep,
):
    """Get the default review ruleset."""
    ruleset = await service.get_default_ruleset()
    if not ruleset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No default ruleset found"
        )
    return ruleset


@router.get(
    "/reviews/rulesets/{ruleset_id}",
    response_model=RuleSetResponse,
    summary="Get a ruleset by ID"
)
async def get_ruleset(
    ruleset_id: str,
    service: ReviewService = ReviewServiceDep,
):
    """Get a ruleset by its ID."""
    ruleset = await service.get_ruleset(ruleset_id)
    if not ruleset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ruleset not found"
        )
    return ruleset
