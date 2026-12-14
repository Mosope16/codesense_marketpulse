# apps/api-gateway/app/api/users.py
"""User management endpoints."""
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, EmailStr
from typing import Optional

from portfolio_shared.auth import get_current_user, TokenData
from portfolio_shared.pagination import paginate, PageParams, PaginatedResponse as PageResponse

router = APIRouter()


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: Optional[str] = None
    is_active: bool
    is_superuser: bool


class UserListResponse(PageResponse[UserResponse]):
    pass


# In-memory user store for demo (shared with auth)
_users: dict[str, dict] = {}


@router.get("", response_model=UserListResponse)
async def list_users(
    page_params: PageParams = Depends(),
    current_user: TokenData = Depends(get_current_user),
):
    """List users with pagination."""
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )

    users = list(_users.values())
    return paginate(users, page_params, lambda u: UserResponse(**u))


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: str,
    current_user: TokenData = Depends(get_current_user),
):
    """Get user by ID."""
    if current_user.sub != user_id and not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )

    user = next((u for u in _users.values() if u["id"] == user_id), None)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    return UserResponse(**user)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: str,
    full_name: Optional[str] = None,
    is_active: Optional[bool] = None,
    current_user: TokenData = Depends(get_current_user),
):
    """Update user."""
    if current_user.sub != user_id and not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )

    user = next((u for u in _users.values() if u["id"] == user_id), None)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    if full_name is not None:
        user["full_name"] = full_name
    if is_active is not None and current_user.is_superuser:
        user["is_active"] = is_active

    return UserResponse(**user)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: str,
    current_user: TokenData = Depends(get_current_user),
):
    """Delete user."""
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )

    user = next((u for u in _users.values() if u["id"] == user_id), None)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    del _users[user["email"]]