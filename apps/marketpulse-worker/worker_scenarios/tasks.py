import asyncio
import json
import logging

import asyncpg

from portfolio_shared.celery_app import create_celery_app
from portfolio_shared.config import settings
from portfolio_shared.database import normalize_asyncpg_url
from portfolio_shared.redis import get_redis

from worker_scenarios.engine import (
    run_historical_simulation,
    run_monte_carlo,
    run_stress_test,
)

logger = logging.getLogger(__name__)
celery_app = create_celery_app("marketpulse-scenarios")


async def _store_scenario_result(run_id: str, results: dict) -> None:
    dsn = normalize_asyncpg_url(str(settings.database_url))
    connection = await asyncpg.connect(dsn)
    try:
        await connection.execute(
            "UPDATE scenario_runs SET results = $1::jsonb WHERE id = $2",
            json.dumps(results),
            run_id,
        )
    finally:
        await connection.close()


async def _broadcast_completion(run_id: str, user_id: str, results: dict) -> None:
    redis = get_redis()
    try:
        await redis.publish(
            f"insights:{user_id}",
            json.dumps({
                "type": "scenario_completed",
                "run_id": run_id,
                "results": results,
            }, default=str),
        )
    finally:
        await redis.aclose()


@celery_app.task(bind=True, max_retries=3, default_retry_delay=30)
def run_scenario(self, run_id: str, params: dict):
    try:
        portfolio = params.pop("portfolio", [])
        scenario_type = params.get("type", "monte_carlo")

        if scenario_type == "historical":
            results = run_historical_simulation(portfolio, params)
        elif scenario_type == "stress":
            results = run_stress_test(portfolio, params)
        else:
            results = run_monte_carlo(portfolio, params)

        results = {"status": "completed", **results}
        asyncio.run(_store_scenario_result(run_id, results))

        user_id = params.get("user_id", "")
        if user_id:
            asyncio.run(_broadcast_completion(run_id, str(user_id), results))

        return results
    except Exception as exc:
        logger.exception("Scenario run failed")
        raise self.retry(exc=exc) from exc
