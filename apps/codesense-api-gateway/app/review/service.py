# apps/codesense-api-gateway/app/review/service.py
"""Review service - business logic for reviews and comments."""
import json
from collections import defaultdict
from datetime import UTC, datetime, timedelta
from typing import Any

from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.logging import get_logger
from sqlalchemy import select, update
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
    RuleSetUpdate,
)

logger = get_logger(__name__)
_github_service = GitHubService()
_celery_app = create_celery_app("codesense-api-gateway")


class ReviewService:
    """Service for managing code reviews."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.github_service = _github_service
        self.celery_app = _celery_app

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
            if existing.status == ReviewStatus.FAILED:
                existing.status = ReviewStatus.PENDING
                existing.updated_at = datetime.now(UTC)
                await self.db.commit()
                await self.db.refresh(existing)
                self._enqueue_review(existing, review_data)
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

        try:
            self._enqueue_review(review, review_data)
        except Exception:
            review.status = ReviewStatus.FAILED
            review.updated_at = datetime.now(UTC)
            await self.db.commit()
            raise

        return ReviewResponse.model_validate(review)

    def _enqueue_review(self, review: Review, review_data: ReviewCreate) -> None:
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
        if comment_data.feedback is not None:
            comment.feedback = comment_data.feedback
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
        stmt = (
            select(ReviewComment)
            .join(Review, ReviewComment.review_id == Review.id)
            .where(
                ReviewComment.id == comment_id,
                ReviewComment.review_id == review_id,
                Review.installation_id == installation_id,
            )
        )
        result = await self.db.execute(stmt)
        comment = result.scalar_one_or_none()

        if not comment:
            return None

        # Get review details scoped to installation
        review_stmt = select(Review).where(
            Review.id == review_id,
            Review.installation_id == installation_id,
        )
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

    async def update_ruleset(
        self,
        ruleset_id: str,
        ruleset_data: RuleSetUpdate,
        installation_id: int,
    ) -> RuleSetResponse | None:
        """Update an existing ruleset scoped to an installation."""
        stmt = select(RuleSet).where(
            RuleSet.id == ruleset_id,
            RuleSet.installation_id == installation_id,
        )
        ruleset = (await self.db.execute(stmt)).scalar_one_or_none()
        if not ruleset:
            return None

        if ruleset_data.is_default is True:
            await self.db.execute(
                update(RuleSet)
                .where(RuleSet.installation_id == installation_id, RuleSet.id != ruleset_id)
                .values(is_default=False)
            )
        if ruleset_data.name is not None:
            ruleset.name = ruleset_data.name
        if ruleset_data.description is not None:
            ruleset.description = ruleset_data.description
        if ruleset_data.rules is not None:
            ruleset.rules = json.dumps(ruleset_data.rules)
        if ruleset_data.is_default is not None:
            ruleset.is_default = ruleset_data.is_default
        ruleset.updated_at = datetime.now(UTC)

        await self.db.commit()
        await self.db.refresh(ruleset)
        return RuleSetResponse.model_validate(ruleset)

    async def delete_ruleset(self, ruleset_id: str, installation_id: int) -> bool:
        """Delete a ruleset scoped to an installation."""
        stmt = select(RuleSet).where(
            RuleSet.id == ruleset_id,
            RuleSet.installation_id == installation_id,
        )
        ruleset = (await self.db.execute(stmt)).scalar_one_or_none()
        if not ruleset:
            return False
        await self.db.delete(ruleset)
        await self.db.commit()
        return True

    async def get_analytics(self, installation_id: int, days_window: int = 90) -> dict[str, Any]:
        """Compute review analytics from recent persisted reviews and comments."""
        cutoff = datetime.now(UTC) - timedelta(days=days_window)
        reviews = (
            await self.db.execute(
                select(Review)
                .where(
                    Review.installation_id == installation_id,
                    Review.created_at >= cutoff,
                )
                .order_by(Review.created_at.asc())
            )
        ).scalars().all()
        review_ids = [r.id for r in reviews]
        comments: list[ReviewComment] = []
        if review_ids:
            comments = list(
                (
                    await self.db.execute(
                        select(ReviewComment).where(ReviewComment.review_id.in_(review_ids))
                    )
                ).scalars().all()
            )

        reviews_by_day: dict[str, int] = defaultdict(int)
        durations_by_day: dict[str, list[float]] = defaultdict(list)
        all_durations_seconds: list[float] = []
        findings_by_review: dict[str, int] = defaultdict(int)
        severity_counts: dict[str, int] = {"error": 0, "warning": 0, "info": 0}
        review_day: dict[str, str] = {}

        for review in reviews:
            day = review.created_at.strftime("%Y-%m-%d")
            review_day[review.id] = day
            reviews_by_day[day] += 1
            if review.completed_at is not None:
                delta_sec = max((review.completed_at - review.created_at).total_seconds(), 0.0)
                all_durations_seconds.append(delta_sec)
                durations_by_day[day].append(delta_sec / 3600.0)

        findings_by_day: dict[str, int] = defaultdict(int)
        feedback_by_day: dict[str, dict[str, int]] = defaultdict(
            lambda: {"accepted": 0, "dismissed": 0}
        )
        for comment in comments:
            findings_by_review[comment.review_id] += 1
            comment_day = review_day.get(comment.review_id)
            if comment_day:
                findings_by_day[comment_day] += 1
                if comment.feedback in ("accepted", "dismissed"):
                    feedback_by_day[comment_day][comment.feedback] += 1
            body_upper = comment.body.upper()
            if "**ERROR**" in body_upper:
                severity_counts["error"] += 1
            elif "**WARNING**" in body_upper:
                severity_counts["warning"] += 1
            else:
                severity_counts["info"] += 1

        days = sorted(reviews_by_day.keys())
        avg_duration_seconds = (
            sum(all_durations_seconds) / len(all_durations_seconds)
            if all_durations_seconds
            else 0.0
        )
        ai_accuracy = [
            {
                "date": day,
                "accuracy": round(
                    (counts["accepted"] / (counts["accepted"] + counts["dismissed"])) * 100,
                    1,
                ),
            }
            for day, counts in sorted(feedback_by_day.items())
            if counts["accepted"] + counts["dismissed"] > 0
        ]
        return {
            "cycleTime": [
                {
                    "date": day,
                    "hours": round(
                        sum(durations_by_day[day]) / len(durations_by_day[day]), 4
                    )
                    if durations_by_day[day]
                    else 0.0,
                }
                for day in days
            ],
            "defectDetection": [
                {
                    "date": day,
                    "detected": findings_by_day[day],
                    "total": reviews_by_day[day],
                }
                for day in days
            ],
            "aiAccuracy": ai_accuracy,
            "reviewVolume": [
                {"date": day, "reviews": reviews_by_day[day]} for day in days
            ],
            "severityBreakdown": [
                {"severity": sev, "count": count}
                for sev, count in severity_counts.items()
            ],
            "summary": {
                "totalReviews": len(reviews),
                "totalFindings": len(comments),
                "avgDurationSeconds": round(avg_duration_seconds, 1),
            },
        }
