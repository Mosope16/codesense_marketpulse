# Portfolio Platform

Two flagship full-stack AI projects in a shared monorepo:

1. **CodeSense** - AI Code Review Platform (GitHub App)
2. **MarketPulse** - Real-Time Financial Intelligence Dashboard

## Quick Start

```bash
# Install dependencies
npm install
pip install -e packages/python/shared
pip install -e apps/api-gateway
pip install -e apps/worker-base

# Copy environment
cp .env.example .env
# Edit .env with your keys

# Start infrastructure
docker-compose up -d

# Run migrations
npm run db:migrate

# Start development servers
npm run dev
```

## Project Structure

```
portfolio-platform/
├── apps/
│   ├── api-gateway/          # FastAPI gateway (shared)
│   ├── worker-base/          # Celery worker base (shared)
│   ├── codesense-api/        # CodeSense API service
│   ├── codesense-worker/     # CodeSense review workers
│   ├── codesense-ws/         # CodeSense WebSocket server
│   ├── codesense-web/        # CodeSense React frontend
│   ├── marketpulse-api/      # MarketPulse API service
│   ├── marketpulse-worker/   # MarketPulse ingestion/insight workers
│   ├── marketpulse-ws/       # MarketPulse WebSocket server
│   └── marketpulse-web/      # MarketPulse React frontend
├── packages/
│   ├── config/               # Shared ESLint, Prettier, TSConfig
│   ├── types/                # Shared TypeScript types
│   ├── ui/                   # Shared React components
│   └── python/shared/        # Shared Python package
├── observability/            # Prometheus, OTel, Grafana configs
└── docker-compose.yml
```

## Services

| Service | Port | Description |
|---------|------|-------------|
| API Gateway | 8000 | FastAPI REST + WebSocket |
| CodeSense Web | 3001 | Next.js frontend |
| MarketPulse Web | 3002 | Vite React frontend |
| WebSocket (CodeSense) | 8001 | Real-time review updates |
| WebSocket (MarketPulse) | 8002 | Live market data |
| PostgreSQL | 5432 | Primary database |
| TimescaleDB | 5433 | Time-series market data |
| Redis | 6379 | Cache, queues, pub/sub |
| Prometheus | 9090 | Metrics |
| Grafana | 3000 | Dashboards |
| OTel Collector | 4317/4318 | Traces/metrics ingestion |

## Testing

```bash
npm run test           # All tests
npm run test:unit      # Unit tests only
npm run test:integration  # Integration tests
npm run test:e2e       # Playwright E2E tests
```

## Deployment

See [docs/deployment.md](docs/deployment.md)