# Architecture Overview

## High-Level

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   React     │────▶│  FastAPI    │────▶│  PostgreSQL │
│  (Next.js)  │◀───│  (API GW)   │◀───│  (Primary)  │
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
            ┌──────────┐ ┌──────────┐ ┌──────────┐
            │  Celery  │ │  Redis   │ │  WebSocket│
            │ Workers  │ │ Streams  │ │  Server  │
            └────┬─────┘ └──────────┘ └──────────┘
                 │
          ┌──────┴──────┐
          ▼             ▼
    ┌──────────┐  ┌──────────┐
    │  LLM     │  │ External │
    │ Provider │  │ APIs     │
    └──────────┘  └──────────┘
```

## Shared Services

- **API Gateway**: Auth, rate limiting, request routing, OpenAPI docs
- **Worker Base**: Celery config, task retry policy, observability
- **WebSocket Server**: Redis Pub/Sub fan-out, connection management
- **Database**: SQLAlchemy async, Alembic migrations, connection pooling
- **Observability**: OpenTelemetry → Prometheus → Grafana

## Communication Patterns

- **REST**: Synchronous request/response (CRUD, triggers)
- **WebSocket**: Real-time updates (review comments, price ticks)
- **Redis Pub/Sub**: Inter-service events (review completed, insight generated)
- **Celery**: Async task processing (LLM calls, data ingestion)

## Data Flow: CodeSense Review

1. GitHub webhook → API Gateway → Celery queue
2. Worker fetches diff → chunks by file → parallel LLM calls
3. Results aggregated → posted as GitHub review comments
4. WebSocket broadcasts progress → React UI updates live

## Data Flow: MarketPulse Insight

1. Market data WS → Ingestion worker → TimescaleDB + Redis Stream
2. Portfolio snapshot worker → computes P&L → broadcasts delta
3. News ingestion → LLM summarization → insight generation
4. WebSocket pushes insight → React feed updates live