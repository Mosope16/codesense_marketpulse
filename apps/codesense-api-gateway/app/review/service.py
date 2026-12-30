# apps/codesense-api-gateway/app/review/service.py
"""Review service - business logic for reviews and comments."""
import json
from datetime import UTC, datetime

from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.logging import get_logger
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.github.service import GitHubService, ReviewCommentParams
from app.review.models import (
    CommentCreate,
    CommentResponse,
    CommentUpdate,
    Review,
    ReviewComment,
    ReviewCreate,
    ReviewResponse,
    ReviewStatus,
    RuleSet,
    RuleSetCreate,
    RuleSetResponse,
)

logger = get_logger(__name__)


class ReviewService:
    """Service for managing code reviews."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.github_service = GitHubService()
        self.celery_app = create_celery_app("codesense-api-gateway")

    async def create_review(self, review_data: ReviewCreate) -> ReviewResponse:
        """Create a new code review."""
        # Check if review already exists for this PR and commit
        stmt = select(Review).where(
            Review.repo_owner == review_data.repo_owner,
            Review.repo_name == review_data.repo_name,
            Review.pr_number == review_data.pr_number,
            Review.commit_sha == review_data.commit_sha,
        )
        result = await self.db.execute(stmt)
        existing = result.scalar_one_or_none()

        if existing:
            return ReviewResponse.model_validate(existing)

        review = Review(
            repo_owner=review_data.repo_owner,
            repo_name=review_data.repo_name,
            pr_number=review_data.pr_number,
            commit_sha=review_data.commit_sha,
            installation_id=review_data.installation_id,
            ruleset_id=review_data.ruleset_id,
            status=ReviewStatus.PENDING,
        )
        self.db.add(review)
        try:
            await self.db.commit()
        except IntegrityError:
            await self.db.rollback()
            existing = (await self.db.execute(stmt)).scalar_one_or_none()
            if existing:
                return ReviewResponse.model_validate(existing)
            raise
        await self.db.refresh(review)

        # Trigger async review task (Celery) matching worker ReviewJob shape
        self.celery_app.send_task(
            "worker_review.tasks.review_pull_request",
            args=[
                {
                    "installation_id": review_data.installation_id,
                    "pr_number": review_data.pr_number,
                    "repo_owner": review_data.repo_owner,
                    "repo_name": review_data.repo_name,
                    "check_run_id": None,
                    "head_sha": review_data.commit_sha,
                    "review_id": review.id,
                }
            ],
            kwargs={},
        )

        return ReviewResponse.model_validate(review)

    async def get_review(
        self, review_id: str, installation_id: int | None = None
    ) -> ReviewResponse | None:
        """Get a review by ID."""
        stmt = select(Review).where(Review.id == review_id)
        if installation_id is not None:
            stmt = stmt.where(Review.installation_id == installation_id)
        result = await self.db.execute(stmt)
        review = result.scalar_one_or_none()

        if not review:
            return None

        return ReviewResponse.model_validate(review)

    async def get_review_with_comments(self, review_id: str) -> ReviewResponse | None:
        """Get a review with all comments."""
        stmt = select(Review).options(
            selectinload(Review.comments).selectinload(ReviewComment.replies)
        ).where(Review.id == review_id)
        result = await self.db.execute(stmt)
        review = result.scalar_one_or_none()

        if not review:
            return None

        return ReviewResponse.model_validate(review)

    async def list_reviews(
        self,
        repo_owner: str,
        repo_name: str,
        pr_number: int,
        installation_id: int | None = None,
    ) -> list[ReviewResponse]:
        """List reviews for a PR."""
        stmt = select(Review).where(
            Review.repo_owner == repo_owner,
            Review.repo_name == repo_name,
            Review.pr_number == pr_number,
        )
        if installation_id is not None:
            stmt = stmt.where(Review.installation_id == installation_id)
        result = await self.db.execute(stmt.order_by(Review.created_at.desc()))
        reviews = result.scalars().all()

        return [ReviewResponse.model_validate(r) for r in reviews]

    async def list_installation_reviews(
        self,
        installation_id: int,
        limit: int = 50,
    ) -> list[ReviewResponse]:
        """List recent reviews for a GitHub App installation."""
        stmt = (
            select(Review)
            .where(Review.installation_id == installation_id)
            .order_by(Review.created_at.desc())
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        reviews = result.scalars().all()
        return [ReviewResponse.model_validate(r) for r in reviews]

    async def update_review_status(
        self, review_id: str, status: ReviewStatus, completed: bool = False
    ) -> ReviewResponse | None:
        """Update review status."""
        stmt = select(Review).where(Review.id == review_id)
        result = await self.db.execute(stmt)
        review = result.scalar_one_or_none()

        if not review:
            return None

        review.status = status
        if completed:
            review.completed_at = datetime.now(UTC)
        review.updated_at = datetime.now(UTC)

        await self.db.commit()
        await self.db.refresh(review)

        return ReviewResponse.model_validate(review)

    async def get_comments(
        self, review_id: str, installation_id: int | None = None
    ) -> list[CommentResponse]:
        """Get all comments for a review."""
        stmt = (
            select(ReviewComment)
            .join(Review, ReviewComment.review_id == Review.id)
            .options(selectinload(ReviewComment.replies))
            .where(ReviewComment.review_id == review_id)
        )
        if installation_id is not None:
            stmt = stmt.where(Review.installation_id == installation_id)
        result = await self.db.execute(
            stmt.order_by(ReviewComment.file_path, ReviewComment.line_number)
        )
        comments = result.scalars().all()

        # Build threaded structure
        comment_map = {c.id: CommentResponse.model_validate(c) for c in comments}
        root_comments = []

        for comment in comment_map.values():
            if comment.parent_id and comment.parent_id in comment_map:
                parent = comment_map[comment.parent_id]
                parent.replies.append(comment)
            else:
                root_comments.append(comment)

        return root_comments

    async def create_comment(
        self,
        review_id: str,
        comment_data: CommentCreate,
        author: str = "codesense",
        installation_id: int | None = None,
    ) -> CommentResponse | None:
        """Create a new comment on a review."""
        stmt = select(Review).where(Review.id == review_id)
        if installation_id is not None:
            stmt = stmt.where(Review.installation_id == installation_id)
        result = await self.db.execute(stmt)
        review = result.scalar_one_or_none()

        if not review:
            return None

        comment = ReviewComment(
            review_id=review_id,
            file_path=comment_data.file_path,
            line_number=comment_data.line_number,
            side=comment_data.side,
            body=comment_data.body,
            comment_type=comment_data.comment_type,
            author=author,
            parent_id=comment_data.parent_id,
        )
        self.db.add(comment)
        await self.db.commit()
        await self.db.refresh(comment, attribute_names=["replies"])

        return CommentResponse.model_validate(comment)

    async def update_comment(
        self,
        comment_id: str,
        comment_data: CommentUpdate,
        installation_id: int | None = None,
    ) -> CommentResponse | None:
        """Update a comment."""
        stmt = (
            select(ReviewComment)
            .join(Review, ReviewComment.review_id == Review.id)
            .where(ReviewComment.id == comment_id)
        )
        if installation_id is not None:
            stmt = stmt.where(Review.installation_id == installation_id)
        result = await self.db.execute(stmt)
        comment = result.scalar_one_or_none()

        if not comment:
            return None

        if comment_data.body is not None:
            comment.body = comment_data.body
            comment.updated_at = datetime.now(UTC)

        await self.db.commit()
        await self.db.refresh(comment, attribute_names=["replies"])

        return CommentResponse.model_validate(comment)

    async def delete_comment(
        self, comment_id: str, installation_id: int | None = None
    ) -> bool:
        """Delete a comment."""
        stmt = (
            select(ReviewComment)
            .join(Review, ReviewComment.review_id == Review.id)
            .where(ReviewComment.id == comment_id)
        )
        if installation_id is not None:
            stmt = stmt.where(Review.installation_id == installation_id)
        result = await self.db.execute(stmt)
        comment = result.scalar_one_or_none()

        if not comment:
            return False

        await self.db.delete(comment)
        await self.db.commit()

        return True

    async def post_comment_to_github(
        self, review_id: str, comment_id: str, installation_id: int
    ) -> CommentResponse | None:
        """Post a comment to GitHub PR."""
        stmt = select(ReviewComment).where(ReviewComment.id == comment_id)
        result = await self.db.execute(stmt)
        comment = result.scalar_one_or_none()

        if not comment:
            return None

        # Get review details
        review_stmt = select(Review).where(Review.id == review_id)
        review_result = await self.db.execute(review_stmt)
        review = review_result.scalar_one_or_none()

        if not review:
            return None

        try:
            gh_comment = await self.github_service.post_review_comment(
                ReviewCommentParams(
                    installation_id=installation_id,
                    repo_owner=review.repo_owner,
                    repo_name=review.repo_name,
                    pr_number=review.pr_number,
                    body=comment.body,
                    commit_id=review.commit_sha,
                    path=comment.file_path,
                    line=comment.line_number,
                    side=comment.side,
                )
            )

            comment.github_comment_id = gh_comment.get("id")
            await self.db.commit()
            await self.db.refresh(comment, attribute_names=["replies"])

            return CommentResponse.model_validate(comment)
        except Exception:
            logger.exception(
                "failed_to_post_review_comment",
                review_id=review_id,
                comment_id=comment_id,
            )
            return None

    async def create_ruleset(
        self, ruleset_data: RuleSetCreate, installation_id: int | None = None
    ) -> RuleSetResponse:
        """Create a new ruleset."""
        ruleset = RuleSet(
            installation_id=installation_id,
            name=ruleset_data.name,
            description=ruleset_data.description,
            rules=json.dumps(ruleset_data.rules),
        )
        self.db.add(ruleset)
        await self.db.commit()
        await self.db.refresh(ruleset)

        return RuleSetResponse.model_validate(ruleset)

    async def get_ruleset(
        self, ruleset_id: str, installation_id: int | None = None
    ) -> RuleSetResponse | None:
        """Get a ruleset by ID."""
        stmt = select(RuleSet).where(RuleSet.id == ruleset_id)
        if installation_id is not None:
            stmt = stmt.where(RuleSet.installation_id == installation_id)
        result = await self.db.execute(stmt)
        ruleset = result.scalar_one_or_none()

        if not ruleset:
            return None

        return RuleSetResponse.model_validate(ruleset)

    async def list_rulesets(
        self, installation_id: int | None = None
    ) -> list[RuleSetResponse]:
        """List all rulesets."""
        stmt = select(RuleSet)
        if installation_id is not None:
            stmt = stmt.where(RuleSet.installation_id == installation_id)
        result = await self.db.execute(stmt.order_by(RuleSet.created_at.desc()))
        rulesets = result.scalars().all()

        return [RuleSetResponse.model_validate(r) for r in rulesets]

    async def get_default_ruleset(
        self, installation_id: int | None = None
    ) -> RuleSetResponse | None:
        """Get the default ruleset."""
        stmt = select(RuleSet).where(RuleSet.is_default)
        if installation_id is not None:
            stmt = stmt.where(RuleSet.installation_id == installation_id)
        result = await self.db.execute(stmt.order_by(RuleSet.updated_at.desc()).limit(1))
        ruleset = result.scalars().first()

        if not ruleset:
            return None

        return RuleSetResponse.model_validate(ruleset)
