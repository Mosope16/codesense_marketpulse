# Development Guide

## Prerequisites

- Node.js 20+
- Python 3.12+
- Docker & Docker Compose
- Git

## Local Setup

```bash
# 1. Clone and install
git clone <repo>
cd portfolio-platform

# 2. Install Node dependencies
npm install

# 3. Install Python packages (editable)
pip install -e packages/python/shared
pip install -e apps/api-gateway
pip install -e apps/worker-base

# 4. Environment
cp .env.example .env
# Edit .env with your API keys

# 5. Start infrastructure
docker-compose up -d

# 6. Run database migrations
npm run db:migrate

# 7. Start dev servers
npm run dev
```

## Available Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start all dev servers (Turborepo) |
| `npm run build` | Build all packages |
| `npm run lint` | Lint all packages |
| `npm run typecheck` | Type-check all packages |
| `npm run test` | Run all tests |
| `npm run test:unit` | Unit tests only |
| `npm run test:integration` | Integration tests |
| `npm run db:migrate` | Run DB migrations |
| `npm run db:reset` | Reset database |

## Python Development

```bash
# Run tests for shared package
cd packages/python/shared && pytest

# Run tests for API gateway
cd apps/api-gateway && pytest

# Run tests for worker base
cd apps/worker-base && pytest

# Format Python code
ruff format .

# Lint Python code
ruff check .

# Type check
mypy .
```

## TypeScript Development

```bash
# Run tests
npm run test

# Lint
npm run lint

# Type check
npm run typecheck

# Format
npm run format
```

## Database

### Migrations

```bash
# Create new migration
cd apps/api-gateway && alembic revision --autogenerate -m "description"

# Apply migrations
npm run db:migrate

# Reset (drop + recreate + migrate)
npm run db:reset
```

### Connect to Database

```bash
# PostgreSQL
psql postgresql://postgres:postgres@localhost:5432/portfolio

# TimescaleDB
psql postgresql://postgres:postgres@localhost:5433/portfolio
```

## Redis

```bash
redis-cli -p 6379
```

## Observability

- **Grafana**: http://localhost:3000 (admin/admin)
- **Prometheus**: http://localhost:9090
- **OTel Collector**: http://localhost:4318 (HTTP), localhost:4317 (gRPC)

## Debugging

### VS Code

Use the launch configurations in `.vscode/launch.json`:

- Python: API Gateway
- Python: Celery Worker
- Node: CodeSense Web
- Node: MarketPulse Web

### Logs

```bash
# Docker logs
docker-compose logs -f api-gateway
docker-compose logs -f worker-base

# Structured logs (JSON in production)
# Human-readable in development
```

## Testing Strategy

### Unit Tests
- Test individual functions/classes in isolation
- Mock external dependencies
- Target: >80% coverage

### Integration Tests
- Test API endpoints with real database
- Test Celery tasks with real Redis
- Run in CI with service containers

### E2E Tests
- Playwright for critical user flows
- Run against staging environment

## Common Issues

### Port Conflicts
If ports are in use, modify `docker-compose.override.yml`:
```yaml
services:
  postgres:
    ports: ["5433:5432"]
```

### Database Connection Refused
Wait for healthcheck to pass, or:
```bash
docker-compose up -d postgres
sleep 5
npm run db:migrate
```

### Module Import Errors
Ensure packages installed in editable mode:
```bash
pip install -e packages/python/shared
```

## Adding New Packages

1. Create package in `packages/` or `apps/`
2. Add `package.json` / `pyproject.toml`
3. Add to Turborepo pipeline in `turbo.json`
4. Update workspace dependencies