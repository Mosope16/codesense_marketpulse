# Portfolio Platform

A Turborepo monorepo housing two full-stack AI applications that share UI, TypeScript, config, and Python infrastructure packages:

1. **CodeSense** — AI code review platform built as a GitHub App with automated PR reviews, custom review rules, live WebSocket status updates, and an editorial Next.js dashboard.
2. **MarketPulse** — Real-time financial intelligence dashboard backed by TimescaleDB, Celery workers, WebSockets, and a Vite + React frontend.

---

## Project Structure

```text
codesense_marketpulse/
├── apps/
│   ├── api-gateway/               # Shared FastAPI gateway base
│   ├── worker-base/               # Shared Celery worker base
│   ├── codesense-api-gateway/     # CodeSense FastAPI API + GitHub App OAuth/webhooks
│   ├── codesense-worker/          # CodeSense Celery AI review worker
│   ├── codesense-websocket/       # CodeSense WebSocket server (live review updates)
│   ├── codesense-frontend/        # CodeSense Next.js 14 frontend
│   ├── marketpulse-api-gateway/   # MarketPulse FastAPI service
│   ├── marketpulse-worker/        # MarketPulse ingestion & insight workers
│   ├── marketpulse-websocket/     # MarketPulse WebSocket server
│   └── marketpulse-web/           # MarketPulse Vite + React frontend
├── packages/
│   ├── config/                    # Shared ESLint, Prettier, TSConfig
│   ├── types/                     # Shared TypeScript types
│   ├── ui/                        # Shared React UI components
│   └── python/shared/             # Shared Python package (portfolio_shared)
├── observability/                 # Prometheus, OpenTelemetry, and Grafana configs
├── tests/e2e/                     # End-to-end Python flow tests
├── docs/                          # Architecture, development, and deployment docs
└── docker-compose.yml
```

---

## Services & Ports

| Service | Host Port | Description |
|---------|-----------|-------------|
| `codesense-frontend` | `3000` | Next.js 14 web app (landing page + workspace) |
| `codesense-api-gateway` | `8000` | FastAPI REST API, GitHub OAuth & webhooks |
| `codesense-websocket` | `8001` | Real-time review status updates |
| `marketpulse-web` | `3002` | Vite + React financial dashboard |
| `marketpulse-api-gateway` | `8002` | MarketPulse FastAPI REST API |
| `marketpulse-websocket` | `8003` | Live market data stream (`8003 → 8002` in container) |
| `postgres` | `5432` | Primary PostgreSQL database |
| `timescaledb` | `5433` | Time-series database for MarketPulse |
| `redis` | `6379` | Cache, Celery broker/backend, pub/sub |
| `grafana` | `3001` | Observability dashboards (`3001 → 3000` in container) |
| `prometheus` | `9090` | Metrics scraping & storage |
| `otel-collector` | `4317`, `4318`, `8888` | OpenTelemetry traces/metrics ingestion |

---

## Quick Start

### Prerequisites

- **Node.js** `>= 20` and **npm**
- **Python** `>= 3.12` (and [`uv`](https://docs.astral.sh/uv/) recommended)
- **Docker** & **Docker Compose**

### 1. Configure environment

```bash
cp .env.example .env
# Edit .env with your GitHub App credentials, LLM API key, and market data keys
```

### 2. Run with Docker Compose (recommended)

Start the core infrastructure and CodeSense services:

```bash
docker compose up -d postgres redis
docker compose up -d --build codesense-api-gateway codesense-websocket codesense-frontend
```

To also start the review worker or MarketPulse services:

```bash
docker compose up -d --build codesense-worker
docker compose up -d --build timescaledb marketpulse-api-gateway marketpulse-worker marketpulse-websocket marketpulse-web
```

> **Note:** Always include `--build` after changing frontend or backend source code so Docker doesn't reuse a stale image. All monorepo Dockerfiles expect the repository root (`.`) as the build context.

### 3. Local development (without running the frontend in Docker)

```bash
# JavaScript / TypeScript workspace dependencies
npm install

# Python shared package + CodeSense API Gateway (with dev tools)
uv pip install --system -e ./packages/python/shared
uv pip install --system -e "./apps/codesense-api-gateway[dev]"
uv pip install --system -e ./apps/codesense-worker

# Run CodeSense frontend locally (http://localhost:3000)
npm run dev --workspace=codesense-frontend

# Or run all workspace dev servers via Turborepo
npm run dev
```

*(Make sure no local process is already bound to ports `3000`, `8000`, or `8001` before starting the Docker containers.)*

---

## Testing & Quality Checks

### JavaScript / TypeScript (Turborepo)

```bash
npm run lint        # ESLint across all JS/TS workspaces
npm run typecheck   # TypeScript checks across all workspaces
npm run test        # Vitest / Jest suites across all workspaces
npm run build       # Production builds across all workspaces
```

Run checks for a single app:

```bash
npm run test --workspace=codesense-frontend
npm run typecheck --workspace=codesense-frontend
npm run lint --workspace=codesense-frontend
```

### Python (CodeSense API Gateway)

```bash
cd apps/codesense-api-gateway
python -m pytest tests/ -v
```

---

## CI/CD & Deployment

- **GitHub Actions**
  - `.github/workflows/ci.yml` — Monorepo Node lint, typecheck, and test.
  - `.github/workflows/codesense-ci.yml` — Path-filtered CodeSense frontend checks and API Gateway `pytest` suite (with Postgres & Redis services).
  - `.github/workflows/codesense-cd.yml` — Path-filtered container builds for all 4 CodeSense services.
- **Deploying `codesense-frontend` on Vercel**
  - Set **Root Directory** to `apps/codesense-frontend` and keep **Include source files outside of the Root Directory** enabled (for `packages/ui`).
  - Environment variables:
    - `API_PROXY_TARGET`: `https://<your-codesense-api-gateway-url>`
    - `NEXT_PUBLIC_API_URL`: leave empty so `/api/v1/*` stays same-origin for OAuth cookies
    - `NEXT_PUBLIC_WEBSOCKET_URL`: `wss://<your-codesense-websocket-url>`
  - Update your backend `CODESENSE_FRONTEND_URL`, `GITHUB_OAUTH_REDIRECT_URL`, `CORS_ORIGINS`, and GitHub App callback URL to match your Vercel domain.

For full infrastructure and Kubernetes details, see:
- [docs/architecture.md](docs/architecture.md)
- [docs/development.md](docs/development.md)
- [docs/deployment.md](docs/deployment.md)

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for branch conventions, commit format, and PR requirements.
