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
cp apps/codesense-frontend/.env.local.example apps/codesense-frontend/.env.local

# 3. Install Python packages (editable)
pip install -e packages/python/shared
pip install -e apps/api-gateway
pip install -e apps/worker-base

# 4. Environment
cp .env.example .env
# Edit .env with your API keys
# Set GITHUB_APP_ID, GITHUB_PRIVATE_KEY, GITHUB_WEBHOOK_SECRET,
# GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, and GITHUB_APP_SLUG.

# 5. Start infrastructure
docker-compose up -d

# 6. Run database migrations
npm run db:migrate

# 7. Start dev servers
npm run dev
```

## GitHub App Installation

Configure the GitHub App with these URLs:

- **Setup URL:** `http://localhost:3000/install`
- **OAuth callback URL:** the value of `GITHUB_OAUTH_REDIRECT_URL`
  (for local frontend development, `http://localhost:3000/api/v1/github/oauth/callback`)
- **Webhook URL:** `https://<public-api-host>/api/v1/github/webhook`
- **Webhook secret:** the same value as `GITHUB_WEBHOOK_SECRET`

Subscribe the app to `installation`, `installation_repositories`, `pull_request`,
and `check_run` events. Grant the repository permissions required by the review
worker (including repository contents and pull requests, plus check runs).
For local webhook testing, expose the API gateway through a trusted HTTPS tunnel
and use that public URL as the webhook URL.

Users first sign in or create an account with GitHub OAuth. This identity-only
authorization requests no repository scopes and does not list repository data.
CodeSense creates a personal workspace from the GitHub account profile; private
email is neither requested nor stored. The GitHub App installation is a separate
step available after sign-in. GitHub controls which repositories are granted to
the App, and the API gateway verifies the signed-in user can access that
installation before listing repository metadata. Review permissions are only
enabled for repositories selected in CodeSense.

### Running AI reviews

The worker calls the configured provider through LiteLLM. Set `LLM_API_KEY` in
the root `.env` file, then choose `LLM_PROVIDER` (`anthropic` or `openai`) and
`LLM_MODEL`. Provider-specific `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` values
can be used instead of the shared key. Recreate the worker after changing these
settings. GitHub must be able to reach the gateway webhook URL, and Redis and
the Celery worker must be running. Pull request diffs are sent to the selected
LLM provider for analysis; only enable reviews for code that your organization
allows you to share with that provider.

After adding or changing the key, apply it to the running worker with:

```bash
docker compose up -d --force-recreate codesense-worker
```

For local frontend development, leave `NEXT_PUBLIC_API_URL` empty so browser
API requests use the Next.js same-origin proxy at `localhost:3000`; this keeps
the HttpOnly session cookie on the same host throughout the OAuth redirect. Use
the ngrok gateway URL for webhook delivery only. In production, set
`CODESENSE_FRONTEND_URL`, `GITHUB_OAUTH_REDIRECT_URL`, `NEXT_PUBLIC_API_URL`,
and `CORS_ORIGINS` to the deployed HTTPS origins before building the frontend.

## Available Commands

| Command                    | Description                       |
| -------------------------- | --------------------------------- |
| `npm run dev`              | Start all dev servers (Turborepo) |
| `npm run build`            | Build all packages                |
| `npm run lint`             | Lint all packages                 |
| `npm run typecheck`        | Type-check all packages           |
| `npm run test`             | Run all tests                     |
| `npm run test:unit`        | Unit tests only                   |
| `npm run test:integration` | Integration tests                 |
| `npm run db:migrate`       | Run DB migrations                 |
| `npm run db:reset`         | Reset database                    |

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
    ports: ['5433:5432']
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
