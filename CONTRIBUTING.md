# Contributing

## Development Workflow

1. Fork and clone
2. Create feature branch: `git checkout -b feat/your-feature`
3. Make changes with tests
4. Run checks: `npm run lint && npm run typecheck && npm run test`
5. Commit with conventional commits: `feat: add your feature`
6. Push and open PR

## Commit Convention

```
<type>(<scope>): <subject>

<body>

<footer>
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`

## Code Style

- Python: Ruff (lint + format), mypy (strict)
- TypeScript: ESLint + Prettier, strict TSConfig
- React: Functional components, hooks, TypeScript

## Testing

- Unit tests for all business logic
- Integration tests for API endpoints
- E2E tests for critical user flows
- Minimum 80% coverage

## PR Requirements

- All CI checks pass
- At least one approval
- No merge conflicts
- Linked issue (if applicable)
