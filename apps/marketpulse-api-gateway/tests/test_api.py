from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from portfolio_shared.auth import get_current_user
from portfolio_shared.database import Base, get_db
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401
from app.main import app


TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:" 


@pytest.fixture
def client():
    engine = create_async_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async def create_schema():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    async def db_override():
        async with session_factory() as session:
            yield session

    async def user_override():
        class User:
            sub = "test"
            email = "test@example.com"
        return User()

    import asyncio
    asyncio.run(create_schema())

    app.dependency_overrides[get_db] = db_override
    app.dependency_overrides[get_current_user] = user_override

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_get_portfolio_empty(client):
    response = client.get("/api/portfolio", headers={"Authorization": "Bearer test"})
    assert response.status_code == 200
    data = response.json()
    assert data["positions"] == []
    assert Decimal(str(data["total_value"])) == Decimal("0")


def test_add_and_update_position(client):
    response = client.post(
        "/api/portfolio/positions",
        headers={"Authorization": "Bearer test"},
        json={"symbol": "AAPL", "qty": "10.5", "avg_cost": "150.25"},
    )
    assert response.status_code == 201
    position = response.json()
    assert position["symbol"] == "AAPL"
    assert Decimal(position["qty"]) == Decimal("10.5")

    response = client.patch(
        f"/api/portfolio/positions/{position['id']}",
        headers={"Authorization": "Bearer test"},
        json={"qty": "12", "avg_cost": "149"},
    )
    assert response.status_code == 200
    assert Decimal(response.json()["qty"]) == Decimal("12")


def test_list_alert_rules(client):
    response = client.post(
        "/api/alerts",
        headers={"Authorization": "Bearer test"},
        json={
            "condition_expr": {"field": "symbol", "operator": "==", "value": "AAPL"},
            "channels": ["websocket"],
            "cooldown_seconds": 300,
        },
    )
    assert response.status_code == 201

    response = client.get("/api/alerts", headers={"Authorization": "Bearer test"})
    assert response.status_code == 200
    assert len(response.json()) == 1
