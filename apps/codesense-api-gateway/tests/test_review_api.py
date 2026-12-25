# apps/codesense-api-gateway/tests/test_review_api.py
import pytest
from fastapi.testclient import TestClient
from portfolio_shared.database import Base, get_db
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.main import app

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


async def override_get_db():
    """Override database dependency for testing."""
    async with TestSessionLocal() as session:
        yield session


@pytest.fixture(autouse=True)
async def setup_test_db():
    """Create tables before each test and drop after."""
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


# Override the database dependency
app.dependency_overrides[get_db] = override_get_db

HTTP_202_ACCEPTED = 202
HTTP_200_OK = 200


def test_trigger_review():
    client = TestClient(app)
    response = client.post(
        "/api/v1/repos/test/repo/prs/1/review",
        json={
            "repo_owner": "test",
            "repo_name": "repo",
            "pr_number": 1,
            "commit_sha": "abc123def456",
            "installation_id": 12345,
            "ruleset_id": None
        }
    )
    assert response.status_code == HTTP_202_ACCEPTED
    data = response.json()
    assert "id" in data
    assert data["repo_owner"] == "test"
    assert data["repo_name"] == "repo"
    assert data["pr_number"] == 1
    assert data["installation_id"] == 12345
    assert data["status"] == "pending"


def test_get_review():
    client = TestClient(app)
    # First create a review
    create_response = client.post(
        "/api/v1/repos/test/repo/prs/1/review",
        json={
            "repo_owner": "test",
            "repo_name": "repo",
            "pr_number": 1,
            "commit_sha": "abc123def456",
            "installation_id": 12345,
            "ruleset_id": None
        }
    )
    assert create_response.status_code == HTTP_202_ACCEPTED
    review_id = create_response.json()["id"]

    # Now get the review
    response = client.get(f"/api/v1/reviews/{review_id}")
    assert response.status_code == HTTP_200_OK
    data = response.json()
    assert data["id"] == review_id
    assert data["repo_owner"] == "test"
    assert data["installation_id"] == 12345
