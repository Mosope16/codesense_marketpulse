# MarketPulse (Real-Time Financial Intelligence Dashboard) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the core data loop: real-time price ingestion → TimescaleDB → WebSocket broadcast + streaming chart + portfolio grid

**Architecture:** FastAPI API Gateway + Celery Ingestion/Insight Workers + WebSocket Server + React/Vite frontend. Uses shared packages (config, database, redis, celery_app, logging, metrics, tracing, auth, pagination, exceptions, utils) and shared UI components.

**Tech Stack:** Python 3.12, FastAPI, Celery, Redis, TimescaleDB (PostgreSQL), React 18, Vite, Tailwind CSS, shadcn/ui, Visx/Recharts, WebSockets

**Spec:** /home/sope/.claude/plans/2026-12-14-ai-code-review-financial-dashboard-design.md (Project 2 sections)

## Global Constraints

- Python 3.12+, TypeScript 5.5+, React 18, FastAPI 0.110+
- Pydantic v2 with `populate_by_name=True`, SQLAlchemy 2.0 async with asyncpg
- ESLint 9 flat config (`tseslint.config()`), strict TypeScript
- Ruff for Python linting, uv for package management
- Docker multi-stage builds, Docker Compose for local dev
- Market data licensing: free tiers (Twelve Data, Alpha Vantage, Yahoo Finance)
- WebSocket connection limits per provider
- Financial calculations: Decimal, not float
- Regulatory: no investment advice disclaimer, audit trail
- TimescaleDB hypertables for time-series data
- Real-time: <500ms tick → UI update target
- LLM: GPT-4o for synthesis, 4o-mini for classification, embeddings for news clustering
- Every insight links to evidence (news URLs, price timestamps, indicator values)

## Review Focus

1. **Market data provider rate limiting / connection drops** — ingestion workers should handle provider limits, reconnect with backoff, gracefully degrade; test with simulated provider throttling
2. **TimescaleDB hypertable insertion performance** — batch inserts, compression policies; test with 100k+ ticks/sec
3. **WebSocket broadcast fan-out latency** — Redis Pub/Sub to multiple clients; test with 1000 concurrent connections
4. **Decimal precision in financial calculations** — P&L, Greeks, Monte Carlo; test with known values, compare to reference
5. **AI insight evidence linking** — every insight must have traceable evidence refs; test with missing/broken evidence URLs

---

### Task 1: Market Data Provider Abstraction & Ingestion Worker

**Files:**

- Create: `apps/marketpulse-api-gateway/`
- Create: `apps/marketpulse-api-gateway/app/market/`
- Create: `apps/marketpulse-api-gateway/app/market/providers.py`
- Create: `apps/marketpulse-api-gateway/app/market/models.py`
- Create: `apps/marketpulse-api-gateway/app/market/ingestion.py`
- Create: `apps/marketpulse-api-gateway/tests/test_market_providers.py`
- Create: `apps/marketpulse-worker/`
- Create: `apps/marketpulse-worker/worker_ingestion/`
- Create: `apps/marketpulse-worker/worker_ingestion/tasks.py`
- Create: `apps/marketpulse-worker/worker_ingestion/normalizer.py`
- Create: `apps/marketpulse-worker/tests/test_ingestion.py`
- Modify: `packages/python/shared/src/portfolio_shared/config.py` (add market data settings)

**Interfaces:**

- Consumes: `portfolio_shared.config.Settings` (API keys), `portfolio_shared.database.get_db` (TimescaleDB), `portfolio_shared.redis.get_redis_pool` (Streams/Pub/Sub), `portfolio_shared.celery_app.create_celery_app`
- Produces: `providers.MarketDataProvider` abstract base, `providers.TwelveDataProvider`, `providers.AlphaVantageProvider`, `providers.YahooFinanceProvider`; `ingestion.ingest_tick()`, `normalizer.normalize_tick()`; Celery task `ingest_market_data`

- [ ] **Step 1: Write failing test for provider abstraction**

```python
# apps/marketpulse-api-gateway/tests/test_market_providers.py
import pytest
from unittest.mock import AsyncMock, patch
from app.market.providers import TwelveDataProvider, AlphaVantageProvider, BaseProvider

@pytest.mark.asyncio
async def test_twelve_data_normalizes_quote():
    provider = TwelveDataProvider(api_key="test")
    mock_response = {
        "values": [{"datetime": "2024-01-15 10:00:00", "open": "190.00", "high": "191.00", "low": "189.50", "close": "190.50", "volume": "1000000"}]
    }
    with patch.object(provider, '_fetch', return_value=mock_response):
        ticks = await provider.fetch_quotes(["AAPL"])
        assert len(ticks) == 1
        assert ticks[0].symbol == "AAPL"
        assert ticks[0].price == 190.50
        assert ticks[0].volume == 1000000

@pytest.mark.asyncio
async def test_provider_handles_rate_limit():
    provider = TwelveDataProvider(api_key="test")
    with patch.object(provider, '_fetch', side_effect=Exception("Rate limit")):
        ticks = await provider.fetch_quotes(["AAPL"])
        assert ticks == []  # Graceful degradation
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/marketpulse-api-gateway && pytest tests/test_market_providers.py -v`
Expected: FAIL with "module not found"

- [ ] **Step 3: Add market data settings to shared config**

File: `packages/python/shared/src/portfolio_shared/config.py`
Add: `twelve_data_api_key`, `alpha_vantage_api_key`, `yahoo_finance_enabled`, `market_data_symbols`, `ingestion_interval_seconds`

- [ ] **Step 4: Implement provider base class & concrete providers**

File: `apps/marketpulse-api-gateway/app/market/providers.py`
`BaseProvider` (ABC): `fetch_quotes(symbols: list[str]) -> list[PriceTick]`, `subscribe_websocket(symbols: list[str], callback)`, `handle_rate_limit()`; concrete classes for each provider with provider-specific normalization

- [ ] **Step 5: Implement PriceTick model & normalizer**

File: `apps/marketpulse-api-gateway/app/market/models.py`
`PriceTick` dataclass: `symbol`, `timestamp`, `bid`, `ask`, `last`, `volume` (all Decimal); `normalizer.normalize_tick(raw: dict, provider: str) -> PriceTick`

- [ ] **Step 6: Implement ingestion worker task**

File: `apps/marketpulse-worker/worker_ingestion/tasks.py`
`@celery_app.task(bind=True, max_retries=5, default_retry_delay=30)`
`def ingest_market_data(self, symbols: list[str]):`

- Fetch from providers (round-robin for redundancy)
- Normalize ticks
- Batch insert to TimescaleDB (COPY for performance)
- Publish to Redis Stream `market:ticks` + Pub/Sub `market:quotes:{symbol}`

- [ ] **Step 7: Run test to verify it passes**

Run: `cd apps/marketpulse-api-gateway && pytest tests/test_market_providers.py -v`
Run: `cd apps/marketpulse-worker && pytest tests/test_ingestion.py -v`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add apps/marketpulse-api-gateway/app/market/ apps/marketpulse-worker/worker_ingestion/ packages/python/shared/src/portfolio_shared/config.py
git commit -m "feat(marketpulse): Market data provider abstraction and ingestion worker"
```

---

### Task 2: TimescaleDB Schema & Portfolio Models

**Files:**

- Create: `apps/marketpulse-api-gateway/app/models/`
- Create: `apps/marketpulse-api-gateway/app/models/timescale.py`
- Create: `apps/marketpulse-api-gateway/app/models/portfolio.py`
- Create: `apps/marketpulse-api-gateway/app/models/insights.py`
- Create: `apps/marketpulse-api-gateway/app/models/alerts.py`
- Create: `apps/marketpulse-api-gateway/app/models/scenarios.py`
- Create: `apps/marketpulse-api-gateway/tests/test_models.py`
- Create: `apps/marketpulse-api-gateway/alembic/versions/` (migrations)

**Interfaces:**

- Consumes: `portfolio_shared.database.Base`, `portfolio_shared.database.get_db`
- Produces: SQLAlchemy models for all TimescaleDB hypertables and regular tables

- [ ] **Step 1: Write failing test for hypertable creation**

```python
# apps/marketpulse-api-gateway/tests/test_models.py
import pytest
from sqlalchemy import inspect
from app.models.timescale import PriceTick, PortfolioPosition, PortfolioSnapshot, NewsArticle, AIInsight, AlertRule, ScenarioRun

def test_price_tick_is_hypertable(engine):
    inspector = inspect(engine)
    # TimescaleDB creates _hypertable_ metadata
    # Check table exists with time partitioning
    assert "price_tick" in inspector.get_table_names()
    # Verify indexes on (symbol, ts)
    indexes = inspector.get_indexes("price_tick")
    assert any("symbol" in idx["column_names"] and "ts" in idx["column_names"] for idx in indexes)

def test_portfolio_position_decimal_precision():
    from app.models.portfolio import PortfolioPosition
    from decimal import Decimal
    pos = PortfolioPosition(symbol="AAPL", qty=Decimal("10.5"), avg_cost=Decimal("150.25"))
    assert pos.qty == Decimal("10.5")
    assert pos.avg_cost == Decimal("150.25")
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/marketpulse-api-gateway && pytest tests/test_models.py -v`
Expected: FAIL with "table not found" / "model not defined"

- [ ] **Step 3: Implement TimescaleDB hypertable models**

File: `apps/marketpulse-api-gateway/app/models/timescale.py`
`PriceTick` (hypertable): `symbol`, `ts`, `bid`, `ask`, `last`, `volume` — `ts` as time column, chunk interval 1 day, compression after 7 days
`PortfolioSnapshot` (hypertable): `user_id`, `ts`, `total_value`, `cash`, `pnl_unrealized`

- [ ] **Step 4: Implement portfolio models**

File: `apps/marketpulse-api-gateway/app/models/portfolio.py`
`PortfolioPosition`: `user_id`, `symbol`, `qty` (Decimal), `avg_cost` (Decimal), `opened_at`
`Portfolio` aggregate: computed properties for `market_value`, `unrealized_pnl`, `total_return_pct`

- [ ] **Step 5: Implement insights & alerts models**

File: `apps/marketpulse-api-gateway/app/models/insights.py`
`NewsArticle`: `source`, `url`, `title`, `summary`, `symbols[]`, `sentiment`, `ts`
`AIInsight`: `user_id`, `type` (news_synthesis, anomaly, narrative, earnings), `payload` (JSON), `evidence_refs[]`, `confidence`, `created_at`

File: `apps/marketpulse-api-gateway/app/models/alerts.py`
`AlertRule`: `user_id`, `condition_expr` (SQL-like or JSONLogic), `channels[]`, `cooldown_seconds`, `enabled`
`TriggeredAlert`: `user_id`, `rule_id`, `payload`, `sent_at`, `channels_sent[]`

- [ ] **Step 6: Implement scenario models**

File: `apps/marketpulse-api-gateway/app/models/scenarios.py`
`ScenarioRun`: `user_id`, `params` (JSON: shocks, correlations, paths), `results` (JSON: percentiles, Greeks), `created_at`

- [ ] **Step 7: Create Alembic migrations**

Run: `cd apps/marketpulse-api-gateway && alembic revision --autogenerate -m "create marketpulse tables"`
Verify migration includes `create_hypertable()` calls and compression policies

- [ ] **Step 8: Run test to verify it passes**

Run: `cd apps/marketpulse-api-gateway && pytest tests/test_models.py -v`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add apps/marketpulse-api-gateway/app/models/ apps/marketpulse-api-gateway/alembic/
git commit -m "feat(marketpulse): TimescaleDB schema and portfolio models"
```

---

### Task 3: WebSocket Server for Real-Time Portfolio Updates

**Files:**

- Create: `apps/marketpulse-websocket/`
- Create: `apps/marketpulse-websocket/websocket_server.py`
- Create: `apps/marketpulse-websocket/portfolio_broadcaster.py`
- Create: `apps/marketpulse-websocket/tests/test_websocket.py`

**Interfaces:**

- Consumes: `portfolio_shared.redis.get_redis_pool` (Pub/Sub: `market:quotes:{symbol}`, `portfolio:delta:{user_id}`, `insights:{user_id}`, `alerts:{user_id}`), `portfolio_shared.config.Settings`
- Produces: WebSocket server on port 8002, handles `WS /ws/portfolio` with per-user channels, authentication via token query param

- [ ] **Step 1: Write failing test for portfolio WebSocket**

```python
# apps/marketpulse-websocket/tests/test_websocket.py
import pytest
import asyncio
import json
from websocket_server import WebSocketServer
from portfolio_broadcaster import PortfolioBroadcaster

@pytest.mark.asyncio
async def test_websocket_receives_quote_updates():
    server = WebSocketServer()
    await server.start()
    try:
        import websockets
        async with websockets.connect("ws://localhost:8002/ws/portfolio?token=test") as ws:
            # Publish quote to Redis
            import redis.asyncio as redis
            r = redis.Redis()
            await r.publish("market:quotes:AAPL", json.dumps({
                "type": "quote", "symbol": "AAPL", "bid": 192.10, "ask": 192.12, "ts": "2024-01-15T10:00:00Z"
            }))
            msg = await asyncio.wait_for(ws.recv(), timeout=1.0)
            data = json.loads(msg)
            assert data["type"] == "quote"
            assert data["symbol"] == "AAPL"
            assert data["bid"] == 192.10
    finally:
        await server.stop()

@pytest.mark.asyncio
async def test_websocket_receives_portfolio_delta():
    server = WebSocketServer()
    broadcaster = PortfolioBroadcaster()
    await server.start()
    try:
        import websockets
        async with websockets.connect("ws://localhost:8002/ws/portfolio?token=test") as ws:
            await broadcaster.broadcast_portfolio_delta("test", {"pnl": 1240.50, "positions": []})
            msg = await asyncio.wait_for(ws.recv(), timeout=1.0)
            data = json.loads(msg)
            assert data["type"] == "portfolio_delta"
            assert data["pnl"] == 1240.50
    finally:
        await server.stop()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/marketpulse-websocket && pytest tests/test_websocket.py -v`
Expected: FAIL with "module not found"

- [ ] **Step 3: Implement WebSocket server with auth**

File: `apps/marketpulse-websocket/websocket_server.py`
`WebSocketServer` with `start()`, `stop()`, `handle_connection(ws, user_id)`; JWT token validation from query param; per-user Redis Pub/Sub subscription; reconnection with exponential backoff

- [ ] **Step 4: Implement portfolio broadcaster**

File: `apps/marketpulse-websocket/portfolio_broadcaster.py`
`PortfolioBroadcaster` class: `broadcast_quote(symbol, data)`, `broadcast_portfolio_delta(user_id, data)`, `broadcast_insight(user_id, insight)`, `broadcast_alert(user_id, alert)`; publishes to Redis channels

- [ ] **Step 5: Run test to verify it passes**

Run: `cd apps/marketpulse-websocket && pytest tests/test_websocket.py -v`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/marketpulse-websocket/
git commit -m "feat(marketpulse): WebSocket server for real-time portfolio updates"
```

---

### Task 4: API Gateway REST Endpoints

**Files:**

- Create: `apps/marketpulse-api-gateway/app/api/`
- Create: `apps/marketpulse-api-gateway/app/api/portfolio.py`
- Create: `apps/marketpulse-api-gateway/app/api/market.py`
- Create: `apps/marketpulse-api-gateway/app/api/insights.py`
- Create: `apps/marketpulse-api-gateway/app/api/alerts.py`
- Create: `apps/marketpulse-api-gateway/app/api/scenarios.py`
- Create: `apps/marketpulse-api-gateway/tests/test_api.py`
- Modify: `apps/marketpulse-api-gateway/app/main.py` (register routers)

**Interfaces:**

- Consumes: `portfolio_shared.database.get_db`, `portfolio_shared.auth.get_current_user`, models from Task 2, `portfolio_broadcaster.PortfolioBroadcaster`
- Produces: REST endpoints per spec (GET/POST/PATCH/DELETE for portfolio, market quotes/history, insights, alerts, scenarios)

- [ ] **Step 1: Write failing test for portfolio API**

```python
# apps/marketpulse-api-gateway/tests/test_api.py
import pytest
from fastapi.testclient import TestClient
from app.main import app

def test_get_portfolio():
    client = TestClient(app)
    response = client.get("/api/portfolio", headers={"Authorization": "Bearer test"})
    assert response.status_code == 200
    data = response.json()
    assert "positions" in data
    assert "total_value" in data

def test_add_position():
    client = TestClient(app)
    response = client.post("/api/portfolio/positions", json={
        "symbol": "AAPL", "qty": 10, "avg_cost": 150.00
    }, headers={"Authorization": "Bearer test"})
    assert response.status_code == 201
    data = response.json()
    assert data["symbol"] == "AAPL"
    assert data["qty"] == 10

def test_get_market_quotes():
    client = TestClient(app)
    response = client.get("/api/market/quotes?symbols=AAPL,MSFT", headers={"Authorization": "Bearer test"})
    assert response.status_code == 200
    data = response.json()
    assert "AAPL" in data
    assert "MSFT" in data
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/marketpulse-api-gateway && pytest tests/test_api.py -v`
Expected: FAIL with "router not found"

- [ ] **Step 3: Implement portfolio router**

File: `apps/marketpulse-api-gateway/app/api/portfolio.py`
GET `/api/portfolio` — returns positions with live P&L (join with latest price_tick)
POST `/api/portfolio/positions` — add position
PATCH `/api/portfolio/positions/{id}` — update qty/avg_cost
DELETE `/api/portfolio/positions/{id}` — remove position

- [ ] **Step 4: Implement market router**

File: `apps/marketpulse-api-gateway/app/api/market.py`
GET `/api/market/quotes?symbols=AAPL,MSFT` — latest prices from Redis cache + TimescaleDB
GET `/api/market/history?symbol=AAPL&interval=1d&range=1y` — time-bucketed aggregates from TimescaleDB

- [ ] **Step 5: Implement insights router**

File: `apps/marketpulse-api-gateway/app/api/insights.py`
GET `/api/insights?unread=true` — paginated insights with evidence links

- [ ] **Step 6: Implement alerts router**

File: `apps/marketpulse-api-gateway/app/api/alerts.py`
GET `/api/alerts` — list rules
POST `/api/alerts` — create rule (validate condition_expr)

- [ ] **Step 7: Implement scenarios router**

File: `apps/marketpulse-api-gateway/app/api/scenarios.py`
POST `/api/scenarios/run` — queue scenario task, return run_id
GET `/api/scenarios/{id}` — get results

- [ ] **Step 8: Register routers in main**

File: `apps/marketpulse-api-gateway/app/main.py`
Include all routers with `/api` prefix

- [ ] **Step 9: Run test to verify it passes**

Run: `cd apps/marketpulse-api-gateway && pytest tests/test_api.py -v`
Expected: PASS

- [ ] **Step 10: Commit**

```bash
git add apps/marketpulse-api-gateway/app/api/ apps/marketpulse-api-gateway/tests/test_api.py
git commit -m "feat(marketpulse): REST API endpoints for portfolio, market, insights, alerts, scenarios"
```

---

### Task 5: Insight Worker (Celery) - News Ingestion & LLM Analysis

**Files:**

- Create: `apps/marketpulse-worker/worker_insights/`
- Create: `apps/marketpulse-worker/worker_insights/tasks.py`
- Create: `apps/marketpulse-worker/worker_insights/news.py`
- Create: `apps/marketpulse-worker/worker_insights/llm.py`
- Create: `apps/marketpulse-worker/worker_insights/detectors.py`
- Create: `apps/marketpulse-worker/tests/test_insights.py`

**Interfaces:**

- Consumes: `portfolio_shared.celery_app`, `portfolio_shared.redis.get_redis_pool`, `portfolio_shared.database.get_db`, models from Task 2, `portfolio_broadcaster.PortfolioBroadcaster`
- Produces: Celery tasks: `ingest_news`, `generate_insights`, `detect_anomalies`; `news.fetch_and_store()`, `llm.generate_insight()`, `detectors.detect_volume_anomaly()`, `detectors.detect_price_anomaly()`

- [ ] **Step 1: Write failing test for insight generation**

```python
# apps/marketpulse-worker/tests/test_insights.py
import pytest
from unittest.mock import AsyncMock, patch
from worker_insights.llm import generate_insight
from worker_insights.detectors import detect_volume_anomaly
from decimal import Decimal

@pytest.mark.asyncio
async def test_generate_news_synthesis_insight():
    mock_response = {
        "type": "news_synthesis",
        "title": "AAPL Supply Chain Watch",
        "summary": "3 articles on AAPL supply chain → neutral, watch Sep event",
        "evidence": [{"url": "https://example.com/1", "title": "Article 1"}],
        "confidence": 0.85,
        "actionable": True
    }
    with patch('worker_insights.llm.completion', return_value=mock_response):
        insight = await generate_insight("news_synthesis", {"symbol": "AAPL", "articles": []}, {})
        assert insight.type == "news_synthesis"
        assert insight.confidence == 0.85
        assert len(insight.evidence) == 1

def test_detect_volume_anomaly():
    # Normal volume: 1M, current: 3M → anomaly
    result = detect_volume_anomaly(current_volume=3_000_000, avg_volume=1_000_000, threshold=2.5)
    assert result.is_anomaly == True
    assert result.ratio == 3.0
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/marketpulse-worker && pytest tests/test_insights.py -v`
Expected: FAIL with "module not found"

- [ ] **Step 3: Implement news ingestion**

File: `apps/marketpulse-worker/worker_insights/news.py`
`fetch_and_store(symbols: list[str])` — fetch from news APIs (NewsAPI, Alpha Vantage news), deduplicate by URL, store in `news_article` table, trigger embedding generation for clustering

- [ ] **Step 4: Implement LLM insight generation**

File: `apps/marketpulse-worker/worker_insights/llm.py`
`generate_insight(type: str, context: dict, portfolio: dict) -> AIInsight` — structured output with evidence refs; use GPT-4o for synthesis, 4o-mini for classification; validate JSON schema

- [ ] **Step 5: Implement anomaly detectors**

File: `apps/marketpulse-worker/worker_insights/detectors.py`
`detect_volume_anomaly(current, avg, threshold) -> AnomalyResult`
`detect_price_anomaly(current, sma, std, threshold) -> AnomalyResult`
`detect_correlation_breakdown(symbol, peer_symbols, window) -> AnomalyResult`

- [ ] **Step 6: Implement Celery insight tasks**

File: `apps/marketpulse-worker/worker_insights/tasks.py`
`@celery_app.task` `ingest_news(symbols)` — scheduled every 15 min
`@celery_app.task` `generate_insights(user_id)` — scheduled + event-driven (on news, on anomaly)
`@celery_app.task` `detect_anomalies(symbols)` — runs on each tick batch

- [ ] **Step 7: Run test to verify it passes**

Run: `cd apps/marketpulse-worker && pytest tests/test_insights.py -v`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add apps/marketpulse-worker/worker_insights/
git commit -m "feat(marketpulse): Insight worker with news ingestion, LLM analysis, anomaly detection"
```

---

### Task 6: Scenario Engine (Monte Carlo, Greeks, Stress Tests)

**Files:**

- Create: `apps/marketpulse-worker/worker_scenarios/`
- Create: `apps/marketpulse-worker/worker_scenarios/engine.py`
- Create: `apps/marketpulse-worker/worker_scenarios/greeks.py`
- Create: `apps/marketpulse-worker/worker_scenarios/tasks.py`
- Create: `apps/marketpulse-worker/tests/test_scenarios.py`

**Interfaces:**

- Consumes: `portfolio_shared.database.get_db`, portfolio models, historical price data from TimescaleDB
- Produces: `engine.run_monte_carlo()`, `engine.run_historical_simulation()`, `engine.run_stress_test()`, `greeks.calculate_greeks()`; Celery task `run_scenario`

- [ ] **Step 1: Write failing test for Monte Carlo**

```python
# apps/marketpulse-worker/tests/test_scenarios.py
import pytest
from decimal import Decimal
from worker_scenarios.engine import run_monte_carlo
from worker_scenarios.greeks import calculate_greeks

def test_monte_carlo_basic():
    portfolio = [{"symbol": "SPY", "qty": 100, "avg_cost": 400}]
    params = {"shock": -0.10, "paths": 1000, "horizon_days": 30}
    result = run_monte_carlo(portfolio, params)
    assert "percentiles" in result
    assert "p5" in result["percentiles"]
    assert "p50" in result["percentiles"]
    assert "p95" in result["percentiles"]
    # P&L should be negative for -10% shock
    assert result["percentiles"]["p50"] < 0

def test_greeks_calculation():
    # Black-Scholes for ATM call
    greeks = calculate_greeks(
        spot=100, strike=100, time_to_expiry=0.25, volatility=0.2, rate=0.05, option_type="call"
    )
    assert abs(greeks["delta"] - 0.5) < 0.05  # ATM delta ~0.5
    assert greeks["gamma"] > 0
    assert greeks["vega"] > 0
    assert greeks["theta"] < 0  # Time decay
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/marketpulse-worker && pytest tests/test_scenarios.py -v`
Expected: FAIL with "module not found"

- [ ] **Step 3: Implement Monte Carlo engine**

File: `apps/marketpulse-worker/worker_scenarios/engine.py`
`run_monte_carlo(portfolio, params)` — geometric Brownian motion, correlated assets via Cholesky decomposition, returns percentile distribution
`run_historical_simulation(portfolio, params)` — bootstrap from historical returns
`run_stress_test(portfolio, params)` — apply shocks (rate, vol, correlation, tail events)

- [ ] **Step 4: Implement Greeks calculator**

File: `apps/marketpulse-worker/worker_scenarios/greeks.py`
Black-Scholes Greeks: delta, gamma, vega, theta, rho; portfolio-level aggregation

- [ ] **Step 5: Implement Celery scenario task**

File: `apps/marketpulse-worker/worker_scenarios/tasks.py`
`@celery_app.task(bind=True)` `run_scenario(self, user_id, params)` — stores result in `scenario_run` table, broadcasts completion via WebSocket

- [ ] **Step 6: Run test to verify it passes**

Run: `cd apps/marketpulse-worker && pytest tests/test_scenarios.py -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/marketpulse-worker/worker_scenarios/
git commit -m "feat(marketpulse): Scenario engine with Monte Carlo, Greeks, stress tests"
```

---

### Task 7: Streaming Chart & Portfolio Grid (Frontend)

**Files:**

- Create: `apps/marketpulse-web/`
- Create: `apps/marketpulse-web/src/components/StreamingChart.tsx`
- Create: `apps/marketpulse-web/src/components/PortfolioGrid.tsx`
- Create: `apps/marketpulse-web/src/components/InsightFeed.tsx`
- Create: `apps/marketpulse-web/src/components/ScenarioBuilder.tsx`
- Create: `apps/marketpulse-web/src/components/AlertPanel.tsx`
- Create: `apps/marketpulse-web/src/components/MarketTicker.tsx`
- Create: `apps/marketpulse-web/src/hooks/usePortfolioWebSocket.ts`
- Create: `apps/marketpulse-web/src/types/market.ts`
- Create: `apps/marketpulse-web/tests/StreamingChart.test.tsx`
- Create: `apps/marketpulse-web/package.json` (Vite + React + Tailwind + shadcn/ui + Visx/Recharts)

**Interfaces:**

- Consumes: Shared UI components, WebSocket `ws://localhost:8002/ws/portfolio`, REST API from Task 4
- Produces: All dashboard components per spec

- [ ] **Step 1: Write failing test for StreamingChart**

```tsx
// apps/marketpulse-web/tests/StreamingChart.test.tsx
import { render, screen } from '@testing-library/react';
import { StreamingChart } from '@/components/StreamingChart';

const mockData = [
  {
    timestamp: '2024-01-15T10:00:00Z',
    open: 190,
    high: 191,
    low: 189.5,
    close: 190.5,
    volume: 1000000,
  },
  {
    timestamp: '2024-01-15T10:01:00Z',
    open: 190.5,
    high: 191.2,
    low: 190,
    close: 191,
    volume: 800000,
  },
];

test('renders candlestick chart', () => {
  render(<StreamingChart data={mockData} symbol="AAPL" />);
  expect(screen.getByText('AAPL')).toBeInTheDocument();
  // Canvas or SVG should exist
  expect(document.querySelector('canvas') || document.querySelector('svg')).toBeInTheDocument();
});

test('updates in real-time via WebSocket', async () => {
  // Mock WebSocket hook
  render(<StreamingChart data={mockData} symbol="AAPL" />);
  // Simulate new tick
  fireEvent(
    window,
    new MessageEvent('message', {
      data: JSON.stringify({ type: 'quote', symbol: 'AAPL', last: 191.5 }),
    })
  );
  // Chart should update (implementation-specific)
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/marketpulse-web && npm test -- tests/StreamingChart.test.tsx`
Expected: FAIL with "module not found"

- [ ] **Step 3: Set up Vite React project with shared UI**

File: `apps/marketpulse-web/package.json` — dependencies: `react`, `vite`, `tailwindcss`, `@visx/*`, `recharts`, `ws`, shared UI from `packages/ui`

- [ ] **Step 4: Implement StreamingChart with Visx**

File: `apps/marketpulse-web/src/components/StreamingChart.tsx`
Real-time candlesticks using `@visx/shape` + `@visx/scale` + `@visx/axis`; WebSocket updates append new candles; crosshair tooltip; timeframe selector (1m, 5m, 1h, 1d); overlay indicators (SMA, VWAP, Bollinger)

- [ ] **Step 5: Implement PortfolioGrid**

File: `apps/marketpulse-web/src/components/PortfolioGrid.tsx`
Virtualized table (react-window) with columns: Symbol, Qty, Avg Cost, Current, P&L, P&L%, Day Change; inline sparklines (recharts `AreaChart`); sortable, filterable

- [ ] **Step 6: Implement InsightFeed**

File: `apps/marketpulse-web/src/components/InsightFeed.tsx`
Card stack with expandable evidence; dismiss/act buttons; filter by type (news, anomaly, narrative, earnings); unread badge

- [ ] **Step 7: Implement ScenarioBuilder**

File: `apps/marketpulse-web/src/components/ScenarioBuilder.tsx`
Form: shock type (market, rate, vol, correlation), magnitude, horizon, paths; preview → run → results comparison (percentile chart, P&L distribution)

- [ ] **Step 8: Implement AlertPanel**

File: `apps/marketpulse-web/src/components/AlertPanel.tsx`
Rule builder with expression editor (JSONLogic or simple DSL); test mode (simulate against historical); channels: push, email, webhook; cooldown setting

- [ ] **Step 9: Implement MarketTicker & ThemeToggle**

File: `apps/marketpulse-web/src/components/MarketTicker.tsx` — horizontal scroll, color-coded change pills
File: `apps/marketpulse-web/src/components/ThemeToggle.tsx` — trading-terminal dark/light, high-contrast mode

- [ ] **Step 10: Implement WebSocket hook**

File: `apps/marketpulse-web/src/hooks/usePortfolioWebSocket.ts`
`usePortfolioWebSocket()` — connects with JWT, handles reconnection, returns `{ quotes, portfolioDelta, insights, alerts, connectionState }`

- [ ] **Step 11: Implement main dashboard page**

File: `apps/marketpulse-web/src/App.tsx` + `src/main.tsx` — layout with sidebar, ticker, chart, grid, insight feed tabs

- [ ] **Step 12: Run test to verify it passes**

Run: `cd apps/marketpulse-web && npm test -- tests/StreamingChart.test.tsx`
Expected: PASS

- [ ] **Step 13: Commit**

```bash
git add apps/marketpulse-web/
git commit -m "feat(marketpulse): Streaming chart, portfolio grid, insight feed, scenario builder, alert panel"
```

---

### Task 8: Docker Compose Integration & E2E Test

**Files:**

- Modify: `docker-compose.yml` (add marketpulse-api-gateway, marketpulse-worker, marketpulse-websocket, marketpulse-web, timescaledb)
- Create: `apps/marketpulse-api-gateway/Dockerfile`
- Create: `apps/marketpulse-worker/Dockerfile`
- Create: `apps/marketpulse-websocket/Dockerfile`
- Create: `apps/marketpulse-web/Dockerfile`
- Create: `tests/e2e/test_marketpulse_flow.py`

**Interfaces:**

- Consumes: All previous tasks' services, TimescaleDB (PostgreSQL with timescaledb extension)
- Produces: Working local stack via `docker compose up`

- [ ] **Step 1: Write failing E2E test**

```python
# tests/e2e/test_marketpulse_flow.py
import pytest
import httpx
import asyncio

@pytest.mark.asyncio
async def test_full_marketpulse_flow():
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # Add position
        resp = await client.post("/api/portfolio/positions", json={
            "symbol": "AAPL", "qty": 10, "avg_cost": 150.00
        }, headers={"Authorization": "Bearer test"})
        assert resp.status_code == 201
        # Get portfolio with live P&L
        resp = await client.get("/api/portfolio", headers={"Authorization": "Bearer test"})
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["positions"]) == 1
        # Get market quotes
        resp = await client.get("/api/market/quotes?symbols=AAPL", headers={"Authorization": "Bearer test"})
        assert resp.status_code == 200
        # Run scenario
        resp = await client.post("/api/scenarios/run", json={
            "shock": -0.10, "paths": 100, "horizon_days": 30
        }, headers={"Authorization": "Bearer test"})
        assert resp.status_code == 202
        run_id = resp.json()["run_id"]
        # Poll for completion
        for _ in range(30):
            resp = await client.get(f"/api/scenarios/{run_id}", headers={"Authorization": "Bearer test"})
            if resp.json()["status"] == "complete":
                break
            await asyncio.sleep(1)
        assert resp.json()["status"] == "complete"
```

- [ ] **Step 2: Run test to verify it fails (services not running)**

Run: `pytest tests/e2e/test_marketpulse_flow.py -v`
Expected: FAIL with connection refused

- [ ] **Step 3: Create Dockerfiles for each service**

Files: `apps/marketpulse-*/Dockerfile` — multi-stage: builder → runner, copy shared packages

- [ ] **Step 4: Update docker-compose.yml**

Add services: `marketpulse-api-gateway` (port 8000), `marketpulse-worker` (ingestion + insights + scenarios), `marketpulse-websocket` (port 8002), `marketpulse-web` (port 3001), `timescaledb` (port 5433); depends on postgres, redis

- [ ] **Step 5: Run docker compose up**

Run: `docker compose up -d`
Wait for health checks (TimescaleDB ready, workers connected)

- [ ] **Step 6: Run E2E test to verify it passes**

Run: `pytest tests/e2e/test_marketpulse_flow.py -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add docker-compose.yml apps/marketpulse-*/Dockerfile tests/e2e/test_marketpulse_flow.py
git commit -m "feat(marketpulse): Docker Compose integration and E2E test"
```

---

### Task 9: GitHub Actions CI/CD for MarketPulse

**Files:**

- Create: `.github/workflows/marketpulse-ci.yml`
- Create: `.github/workflows/marketpulse-cd.yml`

**Interfaces:**

- Consumes: All MarketPulse services, shared packages
- Produces: CI pipeline (lint, typecheck, test, build), CD pipeline (docker push, deploy)

- [ ] **Step 1: Create CI workflow**

File: `.github/workflows/marketpulse-ci.yml`
Jobs: lint (ruff, eslint), typecheck (mypy, tsc), test (pytest, jest), build (docker)

- [ ] **Step 2: Create CD workflow**

File: `.github/workflows/marketpulse-cd.yml`
On merge to main: build & push docker images, deploy to staging/prod

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/marketpulse-*.yml
git commit -m "ci(marketpulse): GitHub Actions CI/CD pipelines"
```

---

### Task 10: Alerting Engine & Notification Delivery

**Files:**

- Create: `apps/marketpulse-worker/worker_alerts/`
- Create: `apps/marketpulse-worker/worker_alerts/engine.py`
- Create: `apps/marketpulse-worker/worker_alerts/delivery.py`
- Create: `apps/marketpulse-worker/worker_alerts/tasks.py`
- Create: `apps/marketpulse-worker/tests/test_alerts.py`

**Interfaces:**

- Consumes: `portfolio_shared.redis.get_redis_pool` (Pub/Sub for triggered alerts), `portfolio_shared.database.get_db`, alert models, `portfolio_broadcaster.PortfolioBroadcaster`
- Produces: `engine.evaluate_rules()`, `delivery.send_push()`, `delivery.send_email()`, `delivery.send_webhook()`; Celery task `check_alerts`, `deliver_alert`

- [ ] **Step 1: Write failing test for alert evaluation**

```python
# apps/marketpulse-worker/tests/test_alerts.py
import pytest
from worker_alerts.engine import evaluate_rule
from decimal import Decimal

def test_price_alert_triggers():
    rule = {"condition": "AAPL > 200", "symbol": "AAPL"}
    # Current price 201 → should trigger
    result = evaluate_rule(rule, {"AAPL": Decimal("201")})
    assert result.triggered == True

def test_drawdown_alert_triggers():
    rule = {"condition": "portfolio.drawdown > 0.05"}
    portfolio = {"total_value": 95000, "peak_value": 100000}  # 5% drawdown
    result = evaluate_rule(rule, portfolio)
    assert result.triggered == True
```

- [ ] **Step 2-6: Implement** (similar pattern to previous tasks)

- [ ] **Step 7: Commit**

```bash
git add apps/marketpulse-worker/worker_alerts/
git commit -m "feat(marketpulse): Alerting engine with multi-channel delivery"
```
