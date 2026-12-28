# Contributing

Thanks for contributing to this monorepo! Keep changes focused, tested, and consistent with the existing architecture.

## Development Workflow

1. Create a branch from `master`:
   ```bash
   git checkout -b feat/your-feature
   ```
2. Make your changes alongside relevant unit or integration tests.
3. Run the checks for the areas you touched (see below).
4. Commit using [Conventional Commits](#commit-convention).
5. Push your branch and open a pull request.

## Local Checks Before Pushing

### TypeScript / React (CodeSense & MarketPulse)

```bash
npm run lint
npm run typecheck
npm run test
```

To scope checks to one workspace:

```bash
npm run lint --workspace=codesense-frontend
npm run typecheck --workspace=codesense-frontend
npm run test --workspace=codesense-frontend
```

### Python

Install the shared package and dev dependencies once:

```bash
uv pip install --system -e ./packages/python/shared
uv pip install --system -e "./apps/codesense-api-gateway[dev]"
```

Run tests:

```bash
cd apps/codesense-api-gateway
python -m pytest tests/ -v
```

### Docker Builds

All monorepo Dockerfiles build from the repository root (`.`):

```bash
docker compose build codesense-frontend
docker compose up -d codesense-frontend
```

## Commit Convention

Use Conventional Commits:

```text
<type>(<scope>): <subject>

[optional body]

[optional footer]
```

- **Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`
- **Examples:**
  - `feat(codesense): add interactive diff demo to landing page`
  - `fix(ci): install dev dependencies before running pytest`
  - `docs(readme): align service ports with docker-compose`

## Code Style

- **Python:** Ruff (lint + format), `mypy` (strict mode), Python 3.12+
- **TypeScript:** ESLint + Prettier, strict TSConfig, prefer `interface` over `type` for object shapes (`@typescript-eslint/consistent-type-definitions`)
- **React / Next.js:** Functional components, hooks, semantic HTML, visible focus states, and `prefers-reduced-motion` support for animations

## Testing Expectations

- Unit tests for business logic and interactive UI states
- Integration tests for API endpoints and webhook handlers
- Do not mock out core error states — keep empty/error states honest when an endpoint is unavailable

## Security & Hygiene

- Never commit `.env`, `.env.local`, `mcp.json`, or any API keys/tokens
- Never commit build/cache artifacts (`.next/`, `node_modules/`, `*.egg-info/`, `.mypy_cache/`, `.ruff_cache/`, `dump.rdb`)
- Rotate any credential immediately if it is accidentally exposed

## Pull Request Requirements

- All GitHub Actions checks pass (`ci.yml`, `codesense-ci.yml`, and `codesense-cd.yml` when applicable)
- No merge conflicts
- Clear description of what changed and how it was verified
- Linked issue (if applicable)
