from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from portfolio_shared.auth import get_current_user
from portfolio_shared.database import get_db
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.alerts import AlertRule

router = APIRouter(prefix="/alerts", tags=["alerts"])


class AlertCreate(BaseModel):
    condition_expr: dict
    channels: list[str] = Field(default_factory=list)
    cooldown_seconds: int = Field(default=300, ge=0)
    enabled: bool = True


class AlertUpdate(BaseModel):
    condition_expr: dict | None = None
    channels: list[str] | None = None
    cooldown_seconds: int | None = Field(default=None, ge=0)
    enabled: bool | None = None


def validate_condition_expr(condition: dict) -> None:
    if not condition:
        raise HTTPException(status_code=422, detail="condition_expr cannot be empty")
    allowed = {"field", "operator", "value", "and", "or", "not"}
    if not set(condition).intersection(allowed):
        raise HTTPException(status_code=422, detail="condition_expr is not a supported JSONLogic expression")


@router.get("")
async def list_alerts(
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    rules = (
        await db.execute(
            select(AlertRule)
            .where(AlertRule.user_id == user.sub)
            .order_by(AlertRule.created_at.desc())
        )
    ).scalars().all()
    return [
        {
            "id": rule.id,
            "user_id": rule.user_id,
            "condition_expr": rule.condition_expr,
            "channels": rule.channels,
            "cooldown_seconds": rule.cooldown_seconds,
            "enabled": rule.enabled,
            "created_at": rule.created_at,
        }
        for rule in rules
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_alert(
    payload: AlertCreate,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    validate_condition_expr(payload.condition_expr)
    rule = AlertRule(
        user_id=user.sub,
        condition_expr=payload.condition_expr,
        channels=payload.channels,
        cooldown_seconds=payload.cooldown_seconds,
        enabled=payload.enabled,
    )
    db.add(rule)
    await db.commit()
    await db.refresh(rule)
    return {
        "id": rule.id,
        "user_id": rule.user_id,
        "condition_expr": rule.condition_expr,
        "channels": rule.channels,
        "cooldown_seconds": rule.cooldown_seconds,
        "enabled": rule.enabled,
        "created_at": rule.created_at,
    }


@router.patch("/{rule_id}")
async def update_alert(
    rule_id: str,
    payload: AlertUpdate,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    rule = (
        await db.execute(
            select(AlertRule).where(AlertRule.id == rule_id, AlertRule.user_id == user.sub)
        )
    ).scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Alert rule not found")

    if payload.condition_expr is not None:
        validate_condition_expr(payload.condition_expr)
        rule.condition_expr = payload.condition_expr
    if payload.channels is not None:
        rule.channels = payload.channels
    if payload.cooldown_seconds is not None:
        rule.cooldown_seconds = payload.cooldown_seconds
    if payload.enabled is not None:
        rule.enabled = payload.enabled

    await db.commit()
    await db.refresh(rule)
    return {"id": rule.id, "condition_expr": rule.condition_expr, "channels": rule.channels,
            "cooldown_seconds": rule.cooldown_seconds, "enabled": rule.enabled}


@router.delete("/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_alert(
    rule_id: str,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    rule = (
        await db.execute(
            select(AlertRule).where(AlertRule.id == rule_id, AlertRule.user_id == user.sub)
        )
    ).scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Alert rule not found")
    await db.delete(rule)
    await db.commit()
