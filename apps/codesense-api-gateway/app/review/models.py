# apps/codesense-api-gateway/app/review/models.py
"""Review models - SQLAlchemy models and Pydantic schemas."""
import json
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any, Optional
from uuid import uuid4

from portfolio_shared.database import Base
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import BigInteger, DateTime, Enum, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship


class ReviewStatus(StrEnum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    FAILED = "failed"


class CommentType(StrEnum):
    AI_SUGGESTION = "ai_suggestion"
    HUMAN_COMMENT = "human_comment"
    INLINE = "inline"


class Review(Base):
    """SQLAlchemy model for a code review."""
    __tablename__ = "reviews"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid4())
    )
    repo_owner: Mapped[str] = mapped_column(String(255), nullable=False)
    repo_name: Mapped[str] = mapped_column(String(255), nullable=False)
    pr_number: Mapped[int] = mapped_column(nullable=False)
    commit_sha: Mapped[str] = mapped_column(String(64), nullable=False)
    installation_id: Mapped[int] = mapped_column(nullable=False)
    status: Mapped[ReviewStatus] = mapped_column(
        Enum(ReviewStatus), default=ReviewStatus.PENDING, nullable=False
    )
    ruleset_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    comments: Mapped[list["ReviewComment"]] = relationship(
        back_populates="review", cascade="all, delete-orphan"
    )

    __table_args__ = (
        Index("ix_reviews_repo_pr", "repo_owner", "repo_name", "pr_number"),
        Index("ix_reviews_status", "status"),
        UniqueConstraint(
            "repo_owner",
            "repo_name",
            "pr_number",
            "commit_sha",
            name="uq_reviews_repo_pr_commit",
        ),
    )


class ReviewComment(Base):
    """SQLAlchemy model for a review comment."""
    __tablename__ = "review_comments"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid4())
    )
    review_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), ForeignKey("reviews.id", ondelete="CASCADE"), nullable=False
    )
    file_path: Mapped[str] = mapped_column(String(512), nullable=False)
    line_number: Mapped[int] = mapped_column(nullable=False)
    side: Mapped[str] = mapped_column(String(10), default="RIGHT", nullable=False)  # LEFT or RIGHT
    comment_type: Mapped[CommentType] = mapped_column(
        Enum(CommentType), default=CommentType.INLINE, nullable=False
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    author: Mapped[str] = mapped_column(String(255), default="codesense", nullable=False)
    parent_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False), ForeignKey("review_comments.id", ondelete="CASCADE"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )
    github_comment_id: Mapped[int | None] = mapped_column(nullable=True)
    feedback: Mapped[str | None] = mapped_column(String(20), nullable=True)

    # Relationships
    review: Mapped["Review"] = relationship(back_populates="comments")
    replies: Mapped[list["ReviewComment"]] = relationship(
        back_populates="parent", cascade="all, delete-orphan"
    )
    parent: Mapped[Optional["ReviewComment"]] = relationship(
        back_populates="replies", remote_side=[id]
    )

    __table_args__ = (
        Index("ix_review_comments_review", "review_id"),
        Index("ix_review_comments_file_line", "file_path", "line_number"),
    )


class RuleSet(Base):
    """SQLAlchemy model for a review rule set."""
    __tablename__ = "rulesets"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid4())
    )
    installation_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    rules: Mapped[str] = mapped_column(Text, nullable=False)  # JSON stored as text
    is_default: Mapped[bool] = mapped_column(default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint("installation_id", "name", name="uq_ruleset_installation_name"),
    )


class InstallationLLMKey(Base):
    """Encrypted per-installation LLM API key for BYOK reviews."""
    __tablename__ = "installation_llm_keys"

    installation_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    encrypted_key: Mapped[str] = mapped_column(Text, nullable=False)
    key_last4: Mapped[str] = mapped_column(String(4), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )


# Pydantic schemas for API

class ReviewCreate(BaseModel):
    """Schema for creating a review."""
    repo_owner: str = Field(..., description="Repository owner")
    repo_name: str = Field(..., description="Repository name")
    pr_number: int = Field(..., description="Pull request number")
    commit_sha: str = Field(..., description="Commit SHA to review")
    installation_id: int = Field(..., description="GitHub App installation ID")
    ruleset_id: str | None = Field(None, description="Optional ruleset ID")


class ReviewResponse(BaseModel):
    """Schema for review response."""
    model_config = ConfigDict(from_attributes=True)

    id: str
    repo_owner: str
    repo_name: str
    pr_number: int
    commit_sha: str
    installation_id: int
    status: ReviewStatus
    ruleset_id: str | None = None
    created_at: datetime
    updated_at: datetime
    completed_at: datetime | None = None


class CommentCreate(BaseModel):
    """Schema for creating a comment."""
    file_path: str = Field(..., description="File path")
    line_number: int = Field(..., description="Line number")
    side: str = Field(default="RIGHT", description="Side of diff (LEFT/RIGHT)")
    body: str = Field(..., description="Comment body")
    comment_type: CommentType = Field(default=CommentType.INLINE, description="Comment type")
    parent_id: str | None = Field(None, description="Parent comment ID for threading")


class CommentResponse(BaseModel):
    """Schema for comment response."""
    model_config = ConfigDict(from_attributes=True)

    id: str
    review_id: str
    file_path: str
    line_number: int
    side: str
    comment_type: CommentType
    body: str
    author: str
    parent_id: str | None = None
    created_at: datetime
    updated_at: datetime
    github_comment_id: int | None = None
    feedback: str | None = None
    replies: list["CommentResponse"] = []


class CommentUpdate(BaseModel):
    """Schema for updating a comment."""
    body: str | None = Field(None, description="Updated comment body")
    feedback: str | None = Field(
        None,
        pattern="^(accepted|dismissed)$",
        description="Reviewer feedback on an AI suggestion",
    )


class RuleSetCreate(BaseModel):
    """Schema for creating a ruleset."""
    name: str = Field(..., description="Ruleset name")
    description: str | None = Field(None, description="Ruleset description")
    rules: dict[str, Any] = Field(..., description="Rules configuration")


class RuleSetUpdate(BaseModel):
    """Schema for updating a ruleset."""
    name: str | None = Field(None, description="Ruleset name")
    description: str | None = Field(None, description="Ruleset description")
    rules: dict[str, Any] | None = Field(None, description="Rules configuration")
    is_default: bool | None = Field(None, description="Mark as default ruleset")


class WorkspacePreferences(BaseModel):
    """Per-installation review and notification preferences."""
    auto_review_drafts: bool = Field(default=False, description="Review draft pull requests")
    min_severity: str = Field(
        default="info",
        pattern="^(info|warning|error)$",
        description="Minimum finding severity to surface",
    )
    notify_on_complete: bool = Field(default=True, description="Notify when a review finishes")
    notify_on_failure: bool = Field(default=True, description="Notify when a review fails")


class LLMKeyUpdate(BaseModel):
    """Save or rotate a per-installation LLM API key."""
    provider: str = Field(
        pattern="^(gemini|openai|anthropic)$",
        description="LLM provider for the supplied API key",
    )
    api_key: str = Field(min_length=8, max_length=512, description="Plaintext API key to encrypt")


class LLMKeyStatus(BaseModel):
    """Masked status returned to the browser; never contains plaintext keys."""
    configured: bool
    provider: str | None = None
    last4: str | None = None


class RuleSetResponse(BaseModel):
    """Schema for ruleset response."""
    model_config = ConfigDict(from_attributes=True)

    id: str
    installation_id: int | None = None
    name: str
    description: str | None = None
    rules: dict[str, Any]
    is_default: bool
    created_at: datetime
    updated_at: datetime

    @field_validator("rules", mode="before")
    @classmethod
    def parse_rules_json(cls, value: Any) -> Any:
        if isinstance(value, str):
            return json.loads(value)
        return value


# Update forward references
CommentResponse.model_rebuild()
