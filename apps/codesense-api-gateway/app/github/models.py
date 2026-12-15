# apps/codesense-api-gateway/app/github/models.py
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum


class ActionType(str, Enum):
    OPENED = "opened"
    CLOSED = "closed"
    SYNCHRONIZE = "synchronize"
    REOPENED = "reopened"
    EDITED = "edited"


class Installation(BaseModel):
    id: int
    account: Dict[str, Any]
    repository_selection: str
    permissions: Dict[str, str]
    events: List[str]
    created_at: datetime
    updated_at: datetime


class PullRequest(BaseModel):
    id: int
    number: int
    title: str
    state: str
    user: Dict[str, Any]
    head: Dict[str, Any]
    base: Dict[str, Any]
    draft: bool = False
    created_at: datetime
    updated_at: datetime
    merged_at: Optional[datetime] = None
    html_url: str
    diff_url: str
    patch_url: str


class Repository(BaseModel):
    id: int
    name: str
    full_name: str
    owner: Dict[str, Any]
    private: bool
    html_url: str
    default_branch: str


class WebhookPayload(BaseModel):
    action: ActionType
    number: int
    pull_request: PullRequest
    repository: Repository
    installation: Optional[Installation] = None
    sender: Dict[str, Any]


class CheckRunOutput(BaseModel):
    title: str
    summary: str
    text: Optional[str] = None
    annotations: List[Dict[str, Any]] = []


class CheckRun(BaseModel):
    name: str
    head_sha: str
    status: str  # queued, in_progress, completed
    conclusion: Optional[str] = None  # success, failure, neutral, cancelled, timed_out, action_required
    output: Optional[CheckRunOutput] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None