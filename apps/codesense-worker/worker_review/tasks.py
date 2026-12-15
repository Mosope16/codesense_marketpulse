# apps/codesense-worker/worker_review/tasks.py
from celery import Celery
from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.config import settings
from portfolio_shared.redis import get_redis_pool

from worker_review.llm import analyze_diff, ReviewComment
from worker_review.cache import compute_diff_hash, get_cached_review, set_cached_review
from app.github.service import GitHubService
from app.review.diff import parse_diff

celery_app = create_celery_app("codesense-worker")


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def review_pull_request(self, installation_id: int, pr_number: int, repo_owner: str, repo_name: str):
    """
    Celery task to review a pull request.

    Args:
        installation_id: GitHub App installation ID
        pr_number: Pull request number
        repo_owner: Repository owner
        repo_name: Repository name
    """
    import asyncio

    async def _review():
        github_service = GitHubService()
        redis_pool = get_redis_pool()

        # Fetch PR diff
        diff_text = await github_service.get_pull_request_diff(
            installation_id=installation_id,
            repo_owner=repo_owner,
            repo_name=repo_name,
            pr_number=pr_number,
        )

        # Parse diff into file diffs
        file_diffs = parse_diff(diff_text)

        all_comments = []

        # Process each file
        for file_diff in file_diffs:
            if file_diff.is_binary:
                continue

            # Get diff text for this file
            file_diff_text = _file_diff_to_text(file_diff)

            # Compute cache key
            diff_hash = compute_diff_hash(
                file_diff_text,
                ruleset_version="v1",
                model="claude-3.5-sonnet"
            )

            # Check cache
            cached = await get_cached_review(redis_pool, diff_hash, "v1", "claude-3.5-sonnet")
            if cached:
                all_comments.extend(cached)
                continue

            # Analyze with LLM
            comments = await analyze_diff(file_diff_text, file_diff.filename, {})
            all_comments.extend(comments)

            # Cache result
            await set_cached_review(redis_pool, diff_hash, "v1", "claude-3.5-sonnet", comments)

        # Post comments to GitHub
        for comment in all_comments:
            await github_service.post_review_comment(
                installation_id=installation_id,
                repo_owner=repo_owner,
                repo_name=repo_name,
                pr_number=pr_number,
                body=comment.message,
                path=comment.file,
                line=comment.line,
                side=comment.side,
            )

        # Publish completion to Redis Pub/Sub for WebSocket
        r = redis.Redis(connection_pool=redis_pool)
        try:
            import json
            await r.publish(f"review:{installation_id}:{repo_owner}:{repo_name}:{pr_number}",
                           json.dumps({"type": "review_complete", "comments_count": len(all_comments)}))
        finally:
            await r.close()

    asyncio.run(_review())


def _file_diff_to_text(file_diff) -> str:
    """Convert FileDiff back to unified diff text for a single file."""
    lines = []
    lines.append(f"diff --git a/{file_diff.old_path or file_diff.filename} b/{file_diff.new_path or file_diff.filename}")

    if file_diff.is_new:
        lines.append("new file mode 100644")
    elif file_diff.is_deleted:
        lines.append("deleted file mode 100644")

    if file_diff.is_renamed and file_diff.similarity_index:
        lines.append(f"similarity index {file_diff.similarity_index}%")
        lines.append(f"rename from {file_diff.old_path}")
        lines.append(f"rename to {file_diff.new_path}")

    lines.append(f"--- a/{file_diff.old_path or file_diff.filename}")
    lines.append(f"+++ b/{file_diff.new_path or file_diff.filename}")

    for chunk in file_diff.chunks:
        lines.append(f"@@ -{chunk.old_start},{chunk.old_lines} +{chunk.new_start},{chunk.new_lines} @@")
        for line in chunk.lines:
            if line.type == "context":
                lines.append(f" {line.content}")
            elif line.type == "add":
                lines.append(f"+{line.content}")
            elif line.type == "delete":
                lines.append(f"-{line.content}")

    return "\n".join(lines)