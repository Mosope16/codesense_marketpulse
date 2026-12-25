import asyncio

import httpx
import pytest

from portfolio_shared.auth import create_access_token


@pytest.mark.asyncio
async def test_full_marketpulse_flow():
    token = create_access_token({"sub": "e2e-user", "email": "e2e@example.com"})
    headers = {"Authorization": f"Bearer {token}"}

    async with httpx.AsyncClient(base_url="http://localhost:8002", timeout=10.0) as client:
        health = await client.get("/health")
        assert health.status_code == 200

        response = await client.post(
            "/api/portfolio/positions",
            json={"symbol": "AAPL", "qty": "10", "avg_cost": "150.00"},
            headers=headers,
        )
        assert response.status_code == 201

        response = await client.get("/api/portfolio", headers=headers)
        assert response.status_code == 200
        portfolio = response.json()
        assert any(position["symbol"] == "AAPL" for position in portfolio["positions"])

        response = await client.get("/api/market/quotes?symbols=AAPL", headers=headers)
        assert response.status_code == 200

        response = await client.post(
            "/api/scenarios/run",
            json={
                "type": "monte_carlo",
                "portfolio": [{"symbol": "AAPL", "qty": 10, "avg_cost": 150.00}],
                "paths": 100,
                "horizon_days": 30,
                "shocks": {"equity": -0.10},
            },
            headers=headers,
        )
        assert response.status_code == 202
        run_id = response.json()["run_id"]

        final = None
        for _ in range(15):
            response = await client.get(f"/api/scenarios/{run_id}", headers=headers)
            assert response.status_code == 200
            final = response.json()
            if final["status"] in {"completed", "complete"}:
                break
            await asyncio.sleep(0.25)

        assert final is not None
        assert final["status"] in {"completed", "complete"}
