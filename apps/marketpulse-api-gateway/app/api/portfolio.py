from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from portfolio_shared.auth import get_current_user
from portfolio_shared.database import get_db
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.portfolio import PortfolioPosition
from app.models.timescale import PriceTick

router = APIRouter(prefix="/portfolio", tags=["portfolio"])


class PositionCreate(BaseModel):
    symbol: str = Field(min_length=1, max_length=32)
    qty: Decimal
    avg_cost: Decimal


class PositionUpdate(BaseModel):
    qty: Decimal | None = None
    avg_cost: Decimal | None = None


class PositionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    symbol: str
    qty: Decimal
    avg_cost: Decimal
    opened_at: object


@router.get("")
async def get_portfolio(
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    positions = (
        await db.execute(select(PortfolioPosition).where(PortfolioPosition.user_id == user.sub))
    ).scalars().all()

    market_value = Decimal("0")
    unrealized_pnl = Decimal("0")
    response_positions = []

    for position in positions:
        latest = (
            await db.execute(
                select(PriceTick.last)
                .where(PriceTick.symbol == position.symbol)
                .order_by(PriceTick.ts.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        price = Decimal(str(latest)) if latest is not None else position.avg_cost
        value = position.qty * price
        pnl = position.qty * (price - position.avg_cost)
        market_value += value
        unrealized_pnl += pnl
        response_positions.append(
            {
                "id": position.id,
                "symbol": position.symbol,
                "qty": str(position.qty),
                "avg_cost": str(position.avg_cost),
                "current_price": str(price),
                "market_value": str(value),
                "unrealized_pnl": str(pnl),
            }
        )

    return {
        "positions": response_positions,
        "market_value": str(market_value),
        "total_value": str(market_value),
        "unrealized_pnl": str(unrealized_pnl),
    }


@router.post("/positions", status_code=status.HTTP_201_CREATED)
async def add_position(
    payload: PositionCreate,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    if payload.qty <= 0:
        raise HTTPException(status_code=422, detail="Quantity must be positive")
    if payload.avg_cost < 0:
        raise HTTPException(status_code=422, detail="Average cost cannot be negative")

    existing = (
        await db.execute(
            select(PortfolioPosition).where(
                PortfolioPosition.user_id == user.sub,
                PortfolioPosition.symbol == payload.symbol.upper(),
            )
        )
    ).scalar_one_or_none()

    if existing:
        existing.qty = payload.qty
        existing.avg_cost = payload.avg_cost
        position = existing
    else:
        position = PortfolioPosition(
            user_id=user.sub,
            symbol=payload.symbol.upper(),
            qty=payload.qty,
            avg_cost=payload.avg_cost,
        )
        db.add(position)

    await db.commit()
    await db.refresh(position)
    return {
        "id": position.id,
        "user_id": position.user_id,
        "symbol": position.symbol,
        "qty": str(position.qty),
        "avg_cost": str(position.avg_cost),
        "opened_at": position.opened_at,
    }


@router.patch("/positions/{position_id}")
async def update_position(
    position_id: str,
    payload: PositionUpdate,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    position = (
        await db.execute(
            select(PortfolioPosition).where(
                PortfolioPosition.id == position_id,
                PortfolioPosition.user_id == user.sub,
            )
        )
    ).scalar_one_or_none()
    if not position:
        raise HTTPException(status_code=404, detail="Position not found")

    if payload.qty is not None:
        if payload.qty <= 0:
            raise HTTPException(status_code=422, detail="Quantity must be positive")
        position.qty = payload.qty
    if payload.avg_cost is not None:
        if payload.avg_cost < 0:
            raise HTTPException(status_code=422, detail="Average cost cannot be negative")
        position.avg_cost = payload.avg_cost

    await db.commit()
    await db.refresh(position)
    return {
        "id": position.id,
        "user_id": position.user_id,
        "symbol": position.symbol,
        "qty": str(position.qty),
        "avg_cost": str(position.avg_cost),
        "opened_at": position.opened_at,
    }


@router.delete("/positions/{position_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_position(
    position_id: str,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    position = (
        await db.execute(
            select(PortfolioPosition).where(
                PortfolioPosition.id == position_id,
                PortfolioPosition.user_id == user.sub,
            )
        )
    ).scalar_one_or_none()
    if not position:
        raise HTTPException(status_code=404, detail="Position not found")
    await db.delete(position)
    await db.commit()
