import pytest
from portfolio_shared.database import Base
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.accounts.models import Account, Workspace
from app.accounts.service import clear_github_installation, upsert_github_account

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"
GITHUB_ACCOUNT_ID = 987
TEST_INSTALLATION_ID = 42


@pytest.mark.asyncio
async def test_github_account_creates_one_persistent_workspace():
    engine = create_async_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    user = {
        "id": GITHUB_ACCOUNT_ID,
        "login": "code-reviewer",
        "name": "Code Reviewer",
        "avatar_url": "https://avatars.githubusercontent.com/u/987",
        "html_url": "https://github.com/code-reviewer",
    }
    async with session_factory() as session:
        first = await upsert_github_account(session, user)
        second = await upsert_github_account(
            session, user, installation_id=TEST_INSTALLATION_ID
        )
        assert second["installation_id"] == TEST_INSTALLATION_ID
        third = await upsert_github_account(session, user)
        assert third["installation_id"] == TEST_INSTALLATION_ID
        await clear_github_installation(session, TEST_INSTALLATION_ID)
        cleared = await session.get(Account, GITHUB_ACCOUNT_ID)
        assert cleared is not None
        assert cleared.installation_id is None
        account_count = await session.scalar(select(func.count()).select_from(Account))
        workspace_count = await session.scalar(select(func.count()).select_from(Workspace))

    assert first["id"] == second["id"] == GITHUB_ACCOUNT_ID
    assert first["workspace_id"] == second["workspace_id"]
    assert first["workspace_name"] == "code-reviewer's workspace"
    assert account_count == 1
    assert workspace_count == 1

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)
    await engine.dispose()
