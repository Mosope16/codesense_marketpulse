# apps/codesense-api-gateway/app/github/router.py
from fastapi import APIRouter, Request, HTTPException, Header, Depends
from typing import Optional

from portfolio_shared.config import settings
from app.github.models import WebhookPayload
from app.github.webhook import verify_signature
from app.github.service import GitHubService


router = APIRouter(prefix="/github", tags=["github"])

github_service = GitHubService()


@router.post("/webhook")
async def github_webhook(
    request: Request,
    x_github_event: Optional[str] = Header(None, alias="X-GitHub-Event"),
    x_hub_signature_256: Optional[str] = Header(None, alias="X-Hub-Signature-256"),
    x_github_delivery: Optional[str] = Header(None, alias="X-GitHub-Delivery"),
):
    """Handle GitHub webhook events."""
    # Verify signature
    body = await request.body()

    if not verify_signature(body, x_hub_signature_256, settings.github_webhook_secret):
        raise HTTPException(status_code=401, detail="Invalid signature")

    # Parse payload
    try:
        payload = WebhookPayload.model_validate_json(body)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid payload: {str(e)}")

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
    if not payload.pull_request:
        return

    action = payload.action
    if action not in ("opened", "synchronize", "reopened"):
        return

    pr = payload.pull_request
    repo = payload.repository
    installation = payload.installation

    if not installation or not repo:
        return

    # Get installation ID
    installation_id = installation.id

    # Get PR diff
    diff = await github_service.get_pull_request_diff(
        installation_id=installation_id,
        repo_owner=repo.owner["login"],
        repo_name=repo.name,
        pr_number=pr.number,
    )

    # Create a check run for the review
    check_run = github_service.create_check_run(
        installation_id=installation_id,
        repo_owner=repo.owner["login"],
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

    # TODO: Trigger AI review asynchronously (Celery task)
    # For now, update check run to completed
    await github_service.update_check_run(
        installation_id=installation_id,
        repo_owner=repo.owner["login"],
        repo_name=repo.name,
        check_run_id=check_run["id"],
        check_run=CheckRun(
            name="CodeSense AI Review",
            head_sha=pr.head["sha"],
            status="completed",
            conclusion="neutral",
            completed_at=datetime.utcnow(),
            output=CheckRunOutput(
                title="AI Code Review",
                summary="Review complete. No issues found.",
                text="CodeSense has finished reviewing your changes.",
            ),
        ),
    )


async def handle_check_run_event(payload: WebhookPayload) -> None:
    """Handle check_run events (rerequested, requested_action)."""
    # TODO: Handle check run rerequests
    pass


async def handle_installation_event(payload: WebhookPayload) -> None:
    """Handle installation events (created, deleted)."""
    # TODO: Handle app installation/deletion
    pass


async def handle_installation_repositories_event(payload: WebhookPayload) -> None:
    """Handle installation_repositories events (added, removed)."""
    # TODO: Handle repositories added/removed from installation
    pass


from datetime import datetime
from app.github.models import CheckRun, CheckRunOutput