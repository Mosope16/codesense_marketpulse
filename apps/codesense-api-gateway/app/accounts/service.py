"""Persistence helpers for GitHub accounts and their initial workspace."""
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.accounts.models import Account, Workspace


async def upsert_github_account(
    db: AsyncSession, user: dict[str, Any]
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
        )
        db.add(account)
    else:
        account.login = login
        account.name = user.get("name")
        account.avatar_url = user.get("avatar_url")
        account.profile_url = user["html_url"]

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
    }
