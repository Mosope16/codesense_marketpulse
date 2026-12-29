"""Persistence helpers for GitHub accounts and their initial workspace."""
from typing import Any

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.accounts.models import Account, Workspace


async def upsert_github_account(
    db: AsyncSession,
    user: dict[str, Any],
    installation_id: int | None = None,
) -> dict[str, str | int | None]:
    github_id = user["id"]
    login = user["login"]
    account = await db.get(Account, github_id)

    if account is None:
        account = Account(
            github_id=github_id,
            login=login,
            name=user.get("name"),
            avatar_url=user.get("avatar_url"),
            profile_url=user["html_url"],
            installation_id=installation_id,
        )
        db.add(account)
    else:
        account.login = login
        account.name = user.get("name")
        account.avatar_url = user.get("avatar_url")
        account.profile_url = user["html_url"]
        if installation_id is not None:
            account.installation_id = installation_id

    workspace = await db.scalar(
        select(Workspace).where(Workspace.owner_github_id == github_id)
    )
    if workspace is None:
        workspace = Workspace(owner_github_id=github_id, name=f"{login}'s workspace")
        db.add(workspace)

    await db.commit()
    await db.refresh(account)
    await db.refresh(workspace)
    return {
        "id": account.github_id,
        "login": account.login,
        "name": account.name,
        "avatar_url": account.avatar_url,
        "html_url": account.profile_url,
        "workspace_id": workspace.id,
        "workspace_name": workspace.name,
        "installation_id": account.installation_id,
    }


async def clear_github_installation(db: AsyncSession, installation_id: int) -> None:
    await db.execute(
        update(Account)
        .where(Account.installation_id == installation_id)
        .values(installation_id=None)
    )
    await db.commit()
