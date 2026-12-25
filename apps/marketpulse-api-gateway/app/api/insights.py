from fastapi import APIRouter, Depends, Query
from portfolio_shared.auth import get_current_user
from portfolio_shared.database import get_db
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.insights import AIInsight

router = APIRouter(prefix="/insights", tags=["insights"])


@router.get("")
async def list_insights(
    unread: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    del unread
    statement = (
        select(AIInsight)
        .where(AIInsight.user_id == user.sub)
        .order_by(AIInsight.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    insights = (await db.execute(statement)).scalars().all()
    return [
        {
            "id": insight.id,
            "type": insight.type,
            "payload": insight.payload,
            "evidence_refs": insight.evidence_refs,
            "confidence": insight.confidence,
            "created_at": insight.created_at,
        }
        for insight in insights
    ]
