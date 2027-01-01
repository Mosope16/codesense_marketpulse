import asyncio
import hashlib
import json
import logging
from datetime import UTC, datetime
from typing import Any, NotRequired, TypedDict

import httpx
import redis.asyncio as redis
from app.github.models import CheckRun, CheckRunOutput
from app.github.service import GitHubService, ReviewCommentParams
from app.review.crypto import decrypt_secret
from app.review.diff import FileDiff, parse_diff
from app.review.models import (
    CommentType,
    InstallationLLMKey,
    Review,
    ReviewStatus,
    RuleSet,
)
from app.review.models import ReviewComment as DbReviewComment
from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.config import settings
from portfolio_shared.database import async_session_factory
from portfolio_shared.redis import close_redis, get_redis_pool
from redis.asyncio import ConnectionPool
from sqlalchemy import delete, select

from worker_review.cache import compute_diff_hash, get_cached_review, set_cached_review
from worker_review.llm import (
    LLMConfigurationError,
    ReviewComment,
    analyze_diff,
    get_llm_model_and_api_key,
)

logger = logging.getLogger(__name__)
celery_app = create_celery_app("codesense-worker")


class ReviewJob(TypedDict):
    installation_id: int
    pr_number: int
    repo_owner: str
    repo_name: str
    check_run_id: int | None
    head_sha: str
    review_id: NotRequired[str | None]


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)  # type: ignore[untyped-decorator]
def review_pull_request(self: Any, job: ReviewJob) -> None:
    """Run an AI review and report its result through the GitHub check run."""
    try:
        asyncio.run(_perform_review(job))
    except LLMConfigurationError:
        logger.exception("AI review configuration error")
        _mark_failed(
            job, "AI review is not configured. Set an LLM provider API key and restart the worker."
        )
        raise
    except Exception as error:
        logger.exception(
            "AI review failed for %s/%s#%s",
            job["repo_owner"],
            job["repo_name"],
            job["pr_number"],
        )
        if self.request.retries >= self.max_retries:
            _mark_failed(
                job,
                "CodeSense could not complete this review. Check the worker logs and try again.",
            )
        raise self.retry(exc=error) from error


async def _load_ruleset_for_job(job: ReviewJob) -> dict[str, Any]:
    async with async_session_factory() as db:
        review_id = job.get("review_id")
        if review_id:
            review = (
                await db.execute(select(Review).where(Review.id == review_id))
            ).scalar_one_or_none()
            if review and review.ruleset_id:
                ruleset = (
                    await db.execute(select(RuleSet).where(RuleSet.id == review.ruleset_id))
                ).scalar_one_or_none()
                if ruleset:
                    return dict(json.loads(ruleset.rules))

        default_ruleset = (
            await db.execute(
                select(RuleSet)
                .where(RuleSet.installation_id == job["installation_id"], RuleSet.is_default)
                .order_by(RuleSet.updated_at.desc())
                .limit(1)
            )
        ).scalars().first()
        if default_ruleset:
            return dict(json.loads(default_ruleset.rules))
    return {}


async def _persist_review_results(
    job: ReviewJob,
    comments: list[ReviewComment],
) -> str:
    now = datetime.now(UTC)
    async with async_session_factory() as db:
        review_id = job.get("review_id")
        review: Review | None = None
        if review_id:
            review = (
                await db.execute(select(Review).where(Review.id == review_id))
            ).scalar_one_or_none()
        if review is None:
            review = (
                await db.execute(
                    select(Review).where(
                        Review.repo_owner == job["repo_owner"],
                        Review.repo_name == job["repo_name"],
                        Review.pr_number == job["pr_number"],
                        Review.commit_sha == job["head_sha"],
                    )
                )
            ).scalar_one_or_none()
        if review is None:
            review = Review(
                repo_owner=job["repo_owner"],
                repo_name=job["repo_name"],
                pr_number=job["pr_number"],
                commit_sha=job["head_sha"],
                installation_id=job["installation_id"],
                status=ReviewStatus.COMPLETED,
                completed_at=now,
                updated_at=now,
            )
            db.add(review)
            await db.flush()
        else:
            review.status = ReviewStatus.COMPLETED
            review.completed_at = now
            review.updated_at = now
            await db.execute(
                delete(DbReviewComment).where(
                    DbReviewComment.review_id == review.id,
                    DbReviewComment.comment_type == CommentType.AI_SUGGESTION,
                )
            )

        for comment in comments:
            db.add(
                DbReviewComment(
                    review_id=review.id,
                    file_path=comment.file,
                    line_number=comment.line,
                    side=comment.side,
                    comment_type=CommentType.AI_SUGGESTION,
                    body=(
                        f"**{comment.severity.upper()}** · {comment.confidence:.0%} confidence\n\n"
                        f"{comment.message}\n\n**Suggested fix:** {comment.suggestion}"
                    ),
                    author="codesense",
                )
            )
        await db.commit()
        return str(review.id)


def _ruleset_version(ruleset: dict[str, Any]) -> str:
    if not ruleset:
        return "v1"
    encoded = json.dumps(ruleset, sort_keys=True).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()[:12]


_SEVERITY_RANK = {"info": 0, "warning": 1, "error": 2}


async def _load_preferences(redis_pool: ConnectionPool, installation_id: int) -> dict[str, Any]:
    client = redis.Redis(connection_pool=redis_pool)
    try:
        raw = await client.get(f"codesense:github:installation:{installation_id}:preferences")
        return dict(json.loads(raw)) if raw else {}
    except (ValueError, TypeError):
        return {}
    finally:
        await client.aclose()


async def _load_min_severity(redis_pool: ConnectionPool, installation_id: int) -> int:
    prefs = await _load_preferences(redis_pool, installation_id)
    min_sev = str(prefs.get("min_severity", "info")).lower()
    return _SEVERITY_RANK.get(min_sev, 0)


async def _send_review_notification(
    redis_pool: ConnectionPool,
    job: ReviewJob,
    event: str,
    summary: str,
    review_id: str | None = None,
) -> None:
    prefs = await _load_preferences(redis_pool, job["installation_id"])
    pref_key = "notify_on_complete" if event == "completed" else "notify_on_failure"
    if not prefs.get(pref_key, True):
        return

    payload = {
        "event": event,
        "installation_id": job["installation_id"],
        "repo_owner": job["repo_owner"],
        "repo_name": job["repo_name"],
        "pr_number": job["pr_number"],
        "review_id": review_id or job.get("review_id"),
        "summary": summary,
    }
    client = redis.Redis(connection_pool=redis_pool)
    try:
        await client.publish(
            f"notifications:{job['installation_id']}",
            json.dumps(payload),
        )
    finally:
        await client.aclose()

    webhook_url = settings.notification_webhook_url
    if webhook_url:
        try:
            async with httpx.AsyncClient(timeout=10) as http:
                await http.post(webhook_url, json=payload)
        except httpx.HTTPError:
            logger.exception("Could not deliver review notification webhook")


async def _load_llm_override_for_job(job: ReviewJob) -> tuple[str | None, str | None]:
    async with async_session_factory() as db:
        record = (
            await db.execute(
                select(InstallationLLMKey).where(
                    InstallationLLMKey.installation_id == job["installation_id"]
                )
            )
        ).scalar_one_or_none()
        if not record:
            return None, None
        return record.provider, decrypt_secret(record.encrypted_key)


async def _perform_review(job: ReviewJob) -> None:
    try:
        provider_override, api_key_override = await _load_llm_override_for_job(job)
        model, _ = get_llm_model_and_api_key(
            provider_override=provider_override,
            api_key_override=api_key_override,
        )
        github_service = GitHubService()
        redis_pool = get_redis_pool()
        ruleset = await _load_ruleset_for_job(job)
        min_rank = await _load_min_severity(redis_pool, job["installation_id"])
        diff_text = await github_service.get_pull_request_diff(
            installation_id=job["installation_id"],
            repo_owner=job["repo_owner"],
            repo_name=job["repo_name"],
            pr_number=job["pr_number"],
        )
        all_comments = await _analyze_file_diffs(
            parse_diff(diff_text),
            redis_pool,
            model,
            ruleset=ruleset,
            provider_override=provider_override,
            api_key_override=api_key_override,
        )
        comments = [
            c for c in all_comments if _SEVERITY_RANK.get(c.severity.lower(), 0) >= min_rank
        ]
        review_id = await _persist_review_results(job, comments)
        await _post_review_comments(github_service, job, comments)
        await _complete_check_run(github_service, job, len(comments))
        await _publish_review_complete(redis_pool, job, len(comments), review_id=review_id)
        await _send_review_notification(
            redis_pool,
            job,
            "completed",
            f"CodeSense found {len(comments)} review finding(s).",
            review_id=review_id,
        )
    finally:
        await close_redis()


async def _analyze_file_diffs(
    file_diffs: list[FileDiff],
    redis_pool: ConnectionPool,
    model: str,
    ruleset: dict[str, Any] | None = None,
    provider_override: str | None = None,
    api_key_override: str | None = None,
) -> list[ReviewComment]:
    resolved_ruleset = ruleset or {}
    version = _ruleset_version(resolved_ruleset)
    comments: list[ReviewComment] = []
    for file_diff in file_diffs:
        if not file_diff.is_binary:
            comments.extend(
                await _analyze_file_diff(
                    file_diff,
                    redis_pool,
                    model,
                    ruleset=resolved_ruleset,
                    ruleset_version=version,
                    provider_override=provider_override,
                    api_key_override=api_key_override,
                )
            )
    return comments


async def _analyze_file_diff(
    file_diff: FileDiff,
    redis_pool: ConnectionPool,
    model: str,
    ruleset: dict[str, Any] | None = None,
    ruleset_version: str = "v1",
    provider_override: str | None = None,
    api_key_override: str | None = None,
) -> list[ReviewComment]:
    diff_text = _file_diff_to_text(file_diff)
    diff_hash = compute_diff_hash(diff_text, ruleset_version=ruleset_version, model=model)
    valid_locations = {
        (line.new_line_num, "RIGHT")
        for chunk in file_diff.chunks
        for line in chunk.lines
        if line.new_line_num is not None
    } | {
        (line.old_line_num, "LEFT")
        for chunk in file_diff.chunks
        for line in chunk.lines
        if line.old_line_num is not None
    }

    cached = await get_cached_review(redis_pool, diff_hash, ruleset_version, model)
    if cached is not None:
        return [comment for comment in cached if (comment.line, comment.side) in valid_locations]

    comments = await analyze_diff(
        diff_text,
        file_diff.filename,
        ruleset or {},
        provider_override=provider_override,
        api_key_override=api_key_override,
    )
    valid_comments = [
        comment for comment in comments if (comment.line, comment.side) in valid_locations
    ]
    if len(valid_comments) != len(comments):
        logger.warning(
            "Discarded AI review comments outside the diff",
            extra={
                "filename": file_diff.filename,
                "discarded_count": len(comments) - len(valid_comments),
            },
        )
    await set_cached_review(redis_pool, diff_hash, ruleset_version, model, valid_comments)
    return valid_comments


async def _post_review_comments(
    github_service: GitHubService,
    job: ReviewJob,
    comments: list[ReviewComment],
) -> None:
    for comment in comments:
        await github_service.post_review_comment(
            ReviewCommentParams(
                installation_id=job["installation_id"],
                repo_owner=job["repo_owner"],
                repo_name=job["repo_name"],
                pr_number=job["pr_number"],
                body=(
                    f"**{comment.severity.upper()}** · {comment.confidence:.0%} confidence\n\n"
                    f"{comment.message}\n\n**Suggested fix:** {comment.suggestion}"
                ),
                commit_id=job["head_sha"],
                path=comment.file,
                line=comment.line,
                side=comment.side,
            )
        )


async def _complete_check_run(
    github_service: GitHubService,
    job: ReviewJob,
    comments_count: int,
) -> None:
    if job["check_run_id"] is None:
        return
    summary = (
        f"CodeSense found {comments_count} review finding(s)."
        if comments_count
        else "CodeSense completed the review and found no actionable issues."
    )
    await github_service.update_check_run(
        installation_id=job["installation_id"],
        repo_owner=job["repo_owner"],
        repo_name=job["repo_name"],
        check_run_id=job["check_run_id"],
        check_run=CheckRun(
            name="CodeSense AI Review",
            head_sha=job["head_sha"],
            status="completed",
            conclusion="neutral" if comments_count else "success",
            completed_at=datetime.now(UTC),
            output=CheckRunOutput(title="AI Code Review", summary=summary),
        ),
    )


async def _publish_review_complete(
    redis_pool: ConnectionPool,
    job: ReviewJob,
    comments_count: int,
    review_id: str | None = None,
) -> None:
    client = redis.Redis(connection_pool=redis_pool)
    resolved_review_id = review_id or job.get("review_id")
    channel = (
        f"review:{resolved_review_id}"
        if resolved_review_id
        else (
            f"review:{job['installation_id']}:{job['repo_owner']}:"
            f"{job['repo_name']}:{job['pr_number']}"
        )
    )
    try:
        await client.publish(
            channel,
            json.dumps(
                {
                    "type": "review_complete",
                    "status": "completed",
                    "comments_count": comments_count,
                }
            ),
        )
    finally:
        await client.aclose()


def _mark_failed(job: ReviewJob, summary: str) -> None:
    try:
        asyncio.run(_mark_check_run_failed(job, summary))
    except Exception:
        logger.exception("Could not mark the GitHub check run as failed")
    try:
        asyncio.run(_notify_failure(job, summary))
    except Exception:
        logger.exception("Could not deliver failure notification")


async def _notify_failure(job: ReviewJob, summary: str) -> None:
    try:
        await _send_review_notification(get_redis_pool(), job, "failed", summary)
    finally:
        await close_redis()


async def _mark_check_run_failed(job: ReviewJob, summary: str) -> None:
    if job["check_run_id"] is None:
        return
    await GitHubService().update_check_run(
        installation_id=job["installation_id"],
        repo_owner=job["repo_owner"],
        repo_name=job["repo_name"],
        check_run_id=job["check_run_id"],
        check_run=CheckRun(
            name="CodeSense AI Review",
            head_sha=job["head_sha"],
            status="completed",
            conclusion="failure",
            completed_at=datetime.now(UTC),
            output=CheckRunOutput(title="AI Code Review failed", summary=summary),
        ),
    )


def _file_diff_to_text(file_diff: FileDiff) -> str:
    """Convert a parsed file diff back to unified diff text."""
    lines = [
        (
            f"diff --git a/{file_diff.old_path or file_diff.filename} "
            f"b/{file_diff.new_path or file_diff.filename}"
        )
    ]

    if file_diff.is_new:
        lines.append("new file mode 100644")
    elif file_diff.is_deleted:
        lines.append("deleted file mode 100644")

    if file_diff.is_renamed and file_diff.similarity_index:
        lines.extend(
            [
                f"similarity index {file_diff.similarity_index}%",
                f"rename from {file_diff.old_path}",
                f"rename to {file_diff.new_path}",
            ]
        )

    lines.extend(
        [
            f"--- a/{file_diff.old_path or file_diff.filename}",
            f"+++ b/{file_diff.new_path or file_diff.filename}",
        ]
    )
    for chunk in file_diff.chunks:
        lines.append(
            f"@@ -{chunk.old_start},{chunk.old_lines} +{chunk.new_start},{chunk.new_lines} @@"
        )
        for line in chunk.lines:
            prefix = {"context": " ", "add": "+", "delete": "-"}.get(line.type)
            if prefix is not None:
                lines.append(f"{prefix}{line.content}")

    return "\n".join(lines)
