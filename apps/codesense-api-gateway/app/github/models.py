# apps/codesense-api-gateway/app/github/models.py
from datetime import datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, Field


class ActionType(StrEnum):
    OPENED = "opened"
    CLOSED = "closed"
    SYNCHRONIZE = "synchronize"
    REOPENED = "reopened"
    EDITED = "edited"
    CREATED = "created"
    DELETED = "deleted"
    ADDED = "added"
    REMOVED = "removed"
    SUSPENDED = "suspended"
    UNSUSPENDED = "unsuspended"


class Installation(BaseModel):
    id: int
    account: dict[str, Any] | None = None
    repository_selection: str | None = None
    permissions: dict[str, str] = Field(default_factory=dict)
    events: list[str] = Field(default_factory=list)
    created_at: datetime | None = None
    updated_at: datetime | None = None


class PullRequest(BaseModel):
    id: int
    number: int
    title: str
    state: str
    user: dict[str, Any]
    head: dict[str, Any]
    base: dict[str, Any]
    draft: bool = False
    created_at: datetime
    updated_at: datetime
    merged_at: datetime | None = None
    html_url: str
    diff_url: str
    patch_url: str


class Repository(BaseModel):
    id: int
    name: str
    full_name: str
    owner: dict[str, Any]
    private: bool
    html_url: str
    default_branch: str
    description: str | None = None
    updated_at: datetime | None = None


class WebhookPayload(BaseModel):
    action: str
    number: int | None = None
    pull_request: PullRequest | None = None
    repository: Repository | None = None
    installation: Installation | None = None
    check_run: dict[str, Any] | None = None
    sender: dict[str, Any] = Field(default_factory=dict)
    repositories_added: list[Repository] = Field(default_factory=list)
    repositories_removed: list[Repository] = Field(default_factory=list)


class CheckRunOutput(BaseModel):
    title: str
    summary: str
    text: str | None = None
    annotations: list[dict[str, Any]] = Field(default_factory=list)


class CheckRun(BaseModel):
    name: str
    head_sha: str
    status: str  # queued, in_progress, completed
    conclusion: str | None = None  # success, failure, neutral, cancelled, timed_out, action_required
    output: CheckRunOutput | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
