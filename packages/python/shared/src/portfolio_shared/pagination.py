# src/portfolio_shared/pagination.py
from typing import Generic, TypeVar, Optional
from pydantic import BaseModel, Field
from sqlalchemy import Select
from sqlalchemy.ext.asyncio import AsyncSession

T = TypeVar("T")


class PageParams(BaseModel):
    page: int = Field(default=1, ge=1)
    size: int = Field(default=20, ge=1, le=100)


class CursorParams(BaseModel):
    cursor: Optional[str] = None
    limit: int = Field(default=20, ge=1, le=100)


class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    page: int
    size: int
    total: int
    pages: int


class CursorResponse(BaseModel, Generic[T]):
    items: list[T]
    next_cursor: Optional[str] = None
    has_more: bool


async def paginate(
    session: AsyncSession,
    query: Select,
    params: PageParams,
) -> PaginatedResponse[T]:
    """Offset-based pagination."""
    from sqlalchemy import func
    from sqlalchemy.future import select

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await session.scalar(count_query) or 0

    # Apply pagination
    offset = (params.page - 1) * params.size
    paginated_query = query.offset(offset).limit(params.size)
    result = await session.execute(paginated_query)
    items = result.scalars().all()

    pages = (total + params.size - 1) // params.size

    return PaginatedResponse(
        items=list(items),
        page=params.page,
        size=params.size,
        total=total,
        pages=pages,
    )


async def paginate_cursor(
    session: AsyncSession,
    query: Select,
    params: CursorParams,
    cursor_column,
) -> CursorResponse[T]:
    """Cursor-based pagination."""
    if params.cursor:
        query = query.where(cursor_column > params.cursor)

    query = query.limit(params.limit + 1)
    result = await session.execute(query)
    items = list(result.scalars().all())

    has_more = len(items) > params.limit
    if has_more:
        items = items[:params.limit]

    next_cursor = str(items[-1].id) if items and has_more else None

    return CursorResponse(
        items=items,
        next_cursor=next_cursor,
        has_more=has_more,
    )