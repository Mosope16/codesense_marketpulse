from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from portfolio_shared.auth import get_current_user
from portfolio_shared.celery_app import celery_app
from portfolio_shared.database import get_db
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.scenarios import ScenarioRun

router = APIRouter(prefix="/scenarios", tags=["scenarios"])


class ScenarioParams(BaseModel):
    type: str = Field(default="monte_carlo")
    portfolio: list[dict] = Field(default_factory=list)
    shocks: dict = Field(default_factory=dict)
    correlations: dict = Field(default_factory=dict)
    paths: int = Field(default=1000, ge=1, le=100000)
    horizon_days: int = Field(default=30, ge=1, le=3650)


@router.post("/run", status_code=status.HTTP_202_ACCEPTED)
async def run_scenario(
    payload: ScenarioParams,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    task_params = payload.model_dump()
    task_params["user_id"] = user.sub

    run = ScenarioRun(
        user_id=user.sub,
        params=task_params,
        results={"status": "queued"},
    )
    db.add(run)
    await db.commit()
    await db.refresh(run)

    try:
        celery_app.send_task(
            "worker_scenarios.tasks.run_scenario",
            args=[run.id, task_params],
        )
    except Exception as exc:
        run.results = {"status": "failed", "error": "Could not enqueue scenario"}
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Scenario worker queue is unavailable",
        ) from exc

    return {"run_id": run.id, "status": "queued"}


@router.get("/{run_id}")
async def get_scenario(
    run_id: str,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    run = (
        await db.execute(
            select(ScenarioRun).where(
                ScenarioRun.id == run_id,
                ScenarioRun.user_id == user.sub,
            )
        )
    ).scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Scenario run not found")

    status_value = run.results.get("status", "completed") if isinstance(run.results, dict) else "completed"
    return {
        "id": run.id,
        "params": run.params,
        "results": run.results,
        "status": status_value,
        "created_at": run.created_at,
    }
