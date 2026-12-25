import asyncio
import json
import logging
from datetime import UTC, datetime
from typing import TypedDict

import redis.asyncio as redis
from app.github.models import CheckRun, CheckRunOutput
from app.github.service import GitHubService, ReviewCommentParams
from app.review.diff import FileDiff, parse_diff
from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.redis import close_redis, get_redis_pool
from redis.asyncio import ConnectionPool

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
    check_run_id: int
    head_sha: str


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def review_pull_request(self, job: ReviewJob) -> None:
    """Run an AI review and report its result through the GitHub check run."""
    try:
        asyncio.run(_perform_review(job))
    except LLMConfigurationError as error:
        logger.error("AI review configuration error: %s", error)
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


async def _perform_review(job: ReviewJob) -> None:
    try:
        model, _ = get_llm_model_and_api_key()
        github_service = GitHubService()
        redis_pool = get_redis_pool()
        diff_text = await github_service.get_pull_request_diff(
            installation_id=job["installation_id"],
            repo_owner=job["repo_owner"],
            repo_name=job["repo_name"],
            pr_number=job["pr_number"],
        )
        comments = await _analyze_file_diffs(parse_diff(diff_text), redis_pool, model)
        await _post_review_comments(github_service, job, comments)
        await _complete_check_run(github_service, job, len(comments))
        await _publish_review_complete(redis_pool, job, len(comments))
    finally:
        await close_redis()


async def _analyze_file_diffs(
    file_diffs: list[FileDiff],
    redis_pool: ConnectionPool,
    model: str,
) -> list[ReviewComment]:
    comments: list[ReviewComment] = []
    for file_diff in file_diffs:
        if not file_diff.is_binary:
            comments.extend(await _analyze_file_diff(file_diff, redis_pool, model))
    return comments


async def _analyze_file_diff(
    file_diff: FileDiff,
    redis_pool: ConnectionPool,
    model: str,
) -> list[ReviewComment]:
    diff_text = _file_diff_to_text(file_diff)
    diff_hash = compute_diff_hash(diff_text, ruleset_version="v1", model=model)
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

    cached = await get_cached_review(redis_pool, diff_hash, "v1", model)
    if cached is not None:
        return [comment for comment in cached if (comment.line, comment.side) in valid_locations]

    comments = await analyze_diff(diff_text, file_diff.filename, {})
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
    await set_cached_review(redis_pool, diff_hash, "v1", model, valid_comments)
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
) -> None:
    client = redis.Redis(connection_pool=redis_pool)
    try:
        await client.publish(
            (
                f"review:{job['installation_id']}:{job['repo_owner']}:"
                f"{job['repo_name']}:{job['pr_number']}"
            ),
            json.dumps({"type": "review_complete", "comments_count": comments_count}),
        )
    finally:
        await client.aclose()


def _mark_failed(job: ReviewJob, summary: str) -> None:
    try:
        asyncio.run(_mark_check_run_failed(job, summary))
    except Exception:
        logger.exception("Could not mark the GitHub check run as failed")


async def _mark_check_run_failed(job: ReviewJob, summary: str) -> None:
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
        f"diff --git a/{file_diff.old_path or file_diff.filename} "
        f"b/{file_diff.new_path or file_diff.filename}"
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
