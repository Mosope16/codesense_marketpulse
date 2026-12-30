# apps/codesense-api-gateway/tests/test_review_api.py
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from jose import jwt
from portfolio_shared.config import settings
from portfolio_shared.database import Base, get_db
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.github.router import get_github_session
from app.github.service import ReviewCommentParams
from app.main import app
from app.review.models import CommentCreate, ReviewCreate, RuleSet
from app.review.service import ReviewService

# Create test database engine (SQLite in-memory)
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

test_engine = create_async_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestSessionLocal = async_sessionmaker(
    test_engine, class_=AsyncSession, expire_on_commit=False
)

INSTALLATION_ID = 12345
OTHER_INSTALLATION_ID = 99999
GITHUB_COMMENT_ID = 456
TEST_PR_NUMBER = 7
TEST_LINE_NUMBER = 12


async def override_get_db():
    """Override database dependency for testing."""
    async with TestSessionLocal() as session:
        yield session


async def override_get_github_session():
    return {
        "user": {"id": 1, "login": "octocat"},
        "workspace": {"id": "ws-1", "name": "octocat's workspace"},
        "installation_id": INSTALLATION_ID,
    }


@pytest.fixture(autouse=True)
async def setup_test_db():
    """Create tables before each test and drop after."""
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_github_session] = override_get_github_session
    yield
    app.dependency_overrides.pop(get_github_session, None)
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


HTTP_201_CREATED = 201
HTTP_202_ACCEPTED = 202
HTTP_200_OK = 200
HTTP_401_UNAUTHORIZED = 401
HTTP_403_FORBIDDEN = 403
HTTP_404_NOT_FOUND = 404


def test_review_endpoints_require_authentication():
    app.dependency_overrides.pop(get_github_session, None)
    client = TestClient(app)

    assert client.get("/api/v1/reviews/rulesets").status_code == HTTP_401_UNAUTHORIZED
    assert client.get("/api/v1/reviews/missing-id").status_code == HTTP_401_UNAUTHORIZED


def test_trigger_review_dispatches_review_job_dict():
    client = TestClient(app)
    send_task = MagicMock()
    with patch("app.review.service._celery_app.send_task", send_task):
        response = client.post(
            "/api/v1/repos/test/repo/prs/1/review",
            json={
                "repo_owner": "test",
                "repo_name": "repo",
                "pr_number": 1,
                "commit_sha": "abc123def456",
                "installation_id": INSTALLATION_ID,
                "ruleset_id": None,
            },
        )

    assert response.status_code == HTTP_202_ACCEPTED
    data = response.json()
    assert data["repo_owner"] == "test"
    assert data["installation_id"] == INSTALLATION_ID
    assert data["status"] == "pending"

    send_task.assert_called_once_with(
        "worker_review.tasks.review_pull_request",
        args=[
            {
                "installation_id": INSTALLATION_ID,
                "pr_number": 1,
                "repo_owner": "test",
                "repo_name": "repo",
                "check_run_id": None,
                "head_sha": "abc123def456",
                "review_id": data["id"],
            }
        ],
        kwargs={},
    )


def test_trigger_review_rejects_mismatched_installation():
    client = TestClient(app)
    response = client.post(
        "/api/v1/repos/test/repo/prs/1/review",
        json={
            "repo_owner": "test",
            "repo_name": "repo",
            "pr_number": 1,
            "commit_sha": "abc123def456",
            "installation_id": OTHER_INSTALLATION_ID,
            "ruleset_id": None,
        },
    )
    assert response.status_code == HTTP_403_FORBIDDEN


def test_get_review_scopes_to_installation():
    client = TestClient(app)
    with patch("app.review.service._celery_app.send_task", MagicMock()):
        create_response = client.post(
            "/api/v1/repos/test/repo/prs/1/review",
            json={
                "repo_owner": "test",
                "repo_name": "repo",
                "pr_number": 1,
                "commit_sha": "abc123def456",
                "installation_id": INSTALLATION_ID,
                "ruleset_id": None,
            },
        )
    assert create_response.status_code == HTTP_202_ACCEPTED
    review_id = create_response.json()["id"]

    response = client.get(f"/api/v1/reviews/{review_id}")
    assert response.status_code == HTTP_200_OK
    assert response.json()["id"] == review_id

    async def other_session():
        return {
            "user": {"id": 2, "login": "other"},
            "workspace": {"id": "ws-2", "name": "other's workspace"},
            "installation_id": OTHER_INSTALLATION_ID,
        }

    app.dependency_overrides[get_github_session] = other_session
    assert client.get(f"/api/v1/reviews/{review_id}").status_code == HTTP_404_NOT_FOUND


def test_ruleset_round_trip_and_installation_scoping():
    client = TestClient(app)
    create_response = client.post(
        "/api/v1/reviews/rulesets",
        json={
            "name": "security-strict",
            "description": "Strict checks",
            "rules": {"severity_threshold": "high", "enabled": True},
        },
    )
    assert create_response.status_code == HTTP_201_CREATED
    created = create_response.json()
    assert created["installation_id"] == INSTALLATION_ID
    assert created["rules"] == {"severity_threshold": "high", "enabled": True}

    list_response = client.get("/api/v1/reviews/rulesets")
    assert list_response.status_code == HTTP_200_OK
    assert len(list_response.json()) == 1
    assert list_response.json()[0]["rules"] == {
        "severity_threshold": "high",
        "enabled": True,
    }

    async def other_session():
        return {
            "user": {"id": 2, "login": "other"},
            "workspace": {"id": "ws-2", "name": "other's workspace"},
            "installation_id": OTHER_INSTALLATION_ID,
        }

    app.dependency_overrides[get_github_session] = other_session
    assert client.get("/api/v1/reviews/rulesets").json() == []
    assert (
        client.get(f"/api/v1/reviews/rulesets/{created['id']}").status_code
        == HTTP_404_NOT_FOUND
    )

    # Another installation can create a ruleset with the same name without colliding
    other_create = client.post(
        "/api/v1/reviews/rulesets",
        json={
            "name": "security-strict",
            "description": "Other tenant rules",
            "rules": {"severity_threshold": "low"},
        },
    )
    assert other_create.status_code == HTTP_201_CREATED
    assert other_create.json()["installation_id"] == OTHER_INSTALLATION_ID


@pytest.mark.asyncio
async def test_post_comment_to_github_passes_review_comment_params():
    async with TestSessionLocal() as db:
        service = ReviewService(db)
        service.celery_app = MagicMock()
        review = await service.create_review(
            ReviewCreate(
                repo_owner="acme",
                repo_name="api",
                pr_number=TEST_PR_NUMBER,
                commit_sha="sha-123",
                installation_id=INSTALLATION_ID,
                ruleset_id=None,
            )
        )
        comment = await service.create_comment(
            review.id,
            CommentCreate(
                file_path="app/main.py",
                line_number=TEST_LINE_NUMBER,
                side="RIGHT",
                body="Guard against None.",
            ),
        )
        assert comment is not None

        with patch.object(
            service.github_service,
            "post_review_comment",
            AsyncMock(return_value={"id": GITHUB_COMMENT_ID}),
        ) as mock_post:
            updated = await service.post_comment_to_github(
                review.id, comment.id, INSTALLATION_ID
            )

            assert updated is not None
            assert updated.github_comment_id == GITHUB_COMMENT_ID
            params = mock_post.await_args.args[0]
        assert isinstance(params, ReviewCommentParams)
        assert params.installation_id == INSTALLATION_ID
        assert params.repo_owner == "acme"
        assert params.repo_name == "api"
        assert params.pr_number == TEST_PR_NUMBER
        assert params.commit_id == "sha-123"
        assert params.path == "app/main.py"
        assert params.line == TEST_LINE_NUMBER


def test_get_review_ws_token_issues_scoped_jwt():
    client = TestClient(app)
    with patch("app.review.service._celery_app.send_task", MagicMock()):
        create_response = client.post(
            "/api/v1/repos/test/repo/prs/1/review",
            json={
                "repo_owner": "test",
                "repo_name": "repo",
                "pr_number": 1,
                "commit_sha": "ws-sha-1",
                "installation_id": INSTALLATION_ID,
                "ruleset_id": None,
            },
        )
    review_id = create_response.json()["id"]

    token_response = client.get(f"/api/v1/reviews/{review_id}/ws-token")
    assert token_response.status_code == HTTP_200_OK
    payload = jwt.decode(
        token_response.json()["token"],
        settings.jwt_secret_key,
        algorithms=[settings.jwt_algorithm],
    )
    assert payload["review_id"] == review_id
    assert payload["installation_id"] == INSTALLATION_ID
    assert "exp" in payload

    async def other_session():
        return {
            "user": {"id": 2, "login": "other"},
            "workspace": {"id": "ws-2", "name": "other's workspace"},
            "installation_id": OTHER_INSTALLATION_ID,
        }

    app.dependency_overrides[get_github_session] = other_session
    assert client.get(f"/api/v1/reviews/{review_id}/ws-token").status_code == HTTP_404_NOT_FOUND


@pytest.mark.asyncio
async def test_create_review_returns_existing_on_integrity_error():
    async with TestSessionLocal() as db:
        service = ReviewService(db)
        send_task = MagicMock()
        service.celery_app.send_task = send_task
        payload = ReviewCreate(
            repo_owner="acme",
            repo_name="api",
            pr_number=TEST_PR_NUMBER,
            commit_sha="race-sha",
            installation_id=INSTALLATION_ID,
            ruleset_id=None,
        )
        created = await service.create_review(payload)
        assert send_task.call_count == 1

        # Simulate a concurrent insert hitting the unique constraint after SELECT returned None
        original_commit = db.commit

        async def failing_commit() -> None:
            raise IntegrityError("duplicate", {}, Exception("UNIQUE constraint failed"))

        with patch.object(db, "commit", failing_commit):
            duplicate = await service.create_review(payload)

        assert duplicate.id == created.id
        assert send_task.call_count == 1
        db.commit = original_commit


@pytest.mark.asyncio
async def test_get_default_ruleset_handles_multiple_defaults():
    async with TestSessionLocal() as db:
        first = RuleSet(
            installation_id=INSTALLATION_ID,
            name="default-a",
            rules='{"enabled": true}',
            is_default=True,
        )
        second = RuleSet(
            installation_id=INSTALLATION_ID,
            name="default-b",
            rules='{"enabled": false}',
            is_default=True,
        )
        db.add_all([first, second])
        await db.commit()

        result = await ReviewService(db).get_default_ruleset(installation_id=INSTALLATION_ID)
        assert result is not None
        assert result.name in {"default-a", "default-b"}


def test_comment_feedback_populates_ai_accuracy():
    client = TestClient(app)
    with patch("app.review.service._celery_app.send_task", MagicMock()):
        review_id = client.post(
            "/api/v1/repos/test/repo/prs/1/review",
            json={
                "repo_owner": "test",
                "repo_name": "repo",
                "pr_number": 1,
                "commit_sha": "acc-sha-1",
                "installation_id": INSTALLATION_ID,
                "ruleset_id": None,
            },
        ).json()["id"]

    c1 = client.post(
        f"/api/v1/reviews/{review_id}/comments",
        json={"file_path": "a.py", "line_number": 1, "body": "**ERROR** bug"},
    ).json()["id"]
    c2 = client.post(
        f"/api/v1/reviews/{review_id}/comments",
        json={"file_path": "b.py", "line_number": 2, "body": "**WARNING** nit"},
    ).json()["id"]

    r1 = client.patch(f"/api/v1/comments/{c1}", json={"feedback": "accepted"})
    r2 = client.patch(f"/api/v1/comments/{c2}", json={"feedback": "dismissed"})
    assert r1.status_code == HTTP_200_OK
    assert r1.json()["feedback"] == "accepted"
    assert r2.status_code == HTTP_200_OK

    analytics = client.get("/api/v1/reviews/analytics").json()
    assert len(analytics["aiAccuracy"]) == 1
    expected_accuracy = 50.0
    assert analytics["aiAccuracy"][0]["accuracy"] == expected_accuracy


@pytest.mark.asyncio
async def test_create_review_marks_failed_on_enqueue_error_and_retries():
    async with TestSessionLocal() as db:
        service = ReviewService(db)
        payload = ReviewCreate(
            repo_owner="acme",
            repo_name="api",
            pr_number=TEST_PR_NUMBER,
            commit_sha="retry-sha",
            installation_id=INSTALLATION_ID,
            ruleset_id=None,
        )
        with (
            patch.object(service.celery_app, "send_task", side_effect=RuntimeError("redis down")),
            pytest.raises(RuntimeError, match="redis down"),
        ):
            await service.create_review(payload)

        with patch.object(service.celery_app, "send_task") as mock_send:
            retried = await service.create_review(payload)
            assert retried.status.value == "pending"
            assert mock_send.call_count == 1
