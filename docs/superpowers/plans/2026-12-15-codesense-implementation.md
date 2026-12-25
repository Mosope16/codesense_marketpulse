# CodeSense (AI Code Review Platform) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the core review loop: PR webhook → diff extraction → LLM analysis → GitHub comment posting + React diff viewer with inline comments

**Architecture:** FastAPI API Gateway + Celery Review Workers + WebSocket Server + React/Next.js frontend. Uses shared packages (config, database, redis, celery_app, logging, metrics, tracing, auth, pagination, exceptions, utils) and shared UI components.

**Tech Stack:** Python 3.12, FastAPI, Celery, Redis, PostgreSQL, Next.js 14, React 18, Tailwind CSS, shadcn/ui, Monaco Editor, Vercel AI SDK / LiteLLM

**Spec:** /home/sope/.claude/plans/2026-12-14-ai-code-review-financial-dashboard-design.md (Project 1 sections)

## Global Constraints

- Python 3.12+, TypeScript 5.5+, React 18, FastAPI 0.110+
- Pydantic v2 with `populate_by_name=True`, SQLAlchemy 2.0 async with asyncpg
- ESLint 9 flat config (`tseslint.config()`), strict TypeScript
- Ruff for Python linting, uv for package management
- Docker multi-stage builds, Docker Compose for local dev
- GitHub App rate limits: 5000 req/hr per install
- LLM token costs: cache aggressively (Redis, 24hr TTL keyed by diff_hash+ruleset_version+model)
- Max 50k tokens/review, chunk large PRs by file
- WebSocket connections per active PR view
- No code stored beyond review duration (data privacy)
- Primary LLM: Claude 3.5 Sonnet / GPT-4o; Fallback: Haiku / 4o-mini
- Structured output: JSON with `file`, `line`, `severity`, `message`, `suggestion`, `confidence`

## Review Focus

1. **GitHub webhook signature verification failure** — invalid payloads should be rejected with 401, not crash; test with tampered payloads and missing headers
2. **LLM structured output parsing failure** — malformed JSON from LLM should not crash worker; test with invalid JSON, missing fields, extra fields
3. **Diff extraction edge cases** — binary files, massive diffs (>10k lines), deleted files, rename detection; test each
4. **WebSocket reconnection with last-event-id** — client resumes after disconnect; test with simulated network interruption
5. **Concurrent review limits per installation** — GitHub rate limit (5000/hr) not exceeded; test burst of PRs

---

### Task 1: GitHub App Setup & Webhook Endpoint

**Files:**

- Create: `apps/codesense-api-gateway/`
- Create: `apps/codesense-api-gateway/app/github/`
- Create: `apps/codesense-api-gateway/app/github/webhook.py`
- Create: `apps/codesense-api-gateway/app/github/models.py`
- Create: `apps/codesense-api-gateway/app/github/service.py`
- Create: `apps/codesense-api-gateway/app/github/router.py`
- Create: `apps/codesense-api-gateway/tests/test_github_webhook.py`
- Modify: `apps/codesense-api-gateway/app/main.py` (register router)
- Modify: `packages/python/shared/src/portfolio_shared/config.py` (add GitHub settings)

**Interfaces:**

- Consumes: `portfolio_shared.config.Settings` (GitHub App credentials), `portfolio_shared.database.get_db`, `portfolio_shared.redis.get_redis_pool`
- Produces: `github.router.router` (FastAPI router), `github.service.GitHubService` class, `github.models.Installation`, `github.models.PullRequest`

- [ ] **Step 1: Write failing test for webhook signature verification**

```python
# apps/codesense-api-gateway/tests/test_github_webhook.py
import pytest
from fastapi.testclient import TestClient
from app.main import app

def test_webhook_rejects_invalid_signature():
    client = TestClient(app)
    payload = b'{"action": "opened", "number": 1}'
    # No X-Hub-Signature-256 header
    response = client.post("/api/github/webhook", content=payload)
    assert response.status_code == 401

def test_webhook_accepts_valid_signature():
    client = TestClient(app)
    payload = b'{"action": "opened", "number": 1}'
    # Valid signature (test will compute it)
    import hmac, hashlib
    secret = "test_secret"
    signature = "sha256=" + hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    response = client.post(
        "/api/github/webhook",
        content=payload,
        headers={"X-Hub-Signature-256": signature}
    )
    assert response.status_code == 200
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/codesense-api-gateway && pytest tests/test_github_webhook.py -v`
Expected: FAIL with "module not found" / "router not registered"

- [ ] **Step 3: Implement GitHub App config in shared config**

File: `packages/python/shared/src/portfolio_shared/config.py`
Add GitHub App settings: `github_app_id`, `github_webhook_secret`, `github_private_key`, `github_client_id`, `github_client_secret`

- [ ] **Step 4: Implement webhook models**

File: `apps/codesense-api-gateway/app/github/models.py`
Classes: `Installation`, `PullRequest`, `WebhookPayload` (Pydantic models matching GitHub webhook events)

- [ ] **Step 5: Implement webhook signature verification**

File: `apps/codesense-api-gateway/app/github/webhook.py`
Function: `verify_signature(payload: bytes, signature_header: str, secret: str) -> bool`

- [ ] **Step 6: Implement GitHub service**

File: `apps/codesense-api-gateway/app/github/service.py`
Class: `GitHubService` with methods: `get_installation()`, `get_repos()`, `create_check_run()`, `post_review_comment()`

- [ ] **Step 7: Implement webhook router**

File: `apps/codesense-api-gateway/app/github/router.py`
POST `/api/github/webhook` — handles `pull_request` events (opened, synchronize, reopened), extracts PR info, queues review job

- [ ] **Step 8: Register router in main app**

File: `apps/codesense-api-gateway/app/main.py`
Import and include `github.router.router`

- [ ] **Step 9: Run test to verify it passes**

Run: `cd apps/codesense-api-gateway && pytest tests/test_github_webhook.py -v`
Expected: PASS

- [ ] **Step 10: Commit**

```bash
git add apps/codesense-api-gateway/ packages/python/shared/src/portfolio_shared/config.py
git commit -m "feat(codesense): GitHub App webhook endpoint with signature verification"
```

---

### Task 2: Diff Extraction & Parsing

**Files:**

- Create: `apps/codesense-api-gateway/app/review/diff.py`
- Create: `apps/codesense-api-gateway/tests/test_diff.py`

**Interfaces:**

- Consumes: `github.service.GitHubService.get_pull_request_diff()`
- Produces: `diff.parse_diff(diff_text: str) -> list[FileDiff]`, `FileDiff` dataclass with `filename`, `old_path`, `new_path`, `chunks: list[DiffChunk]`, `DiffChunk` with `old_start`, `old_lines`, `new_start`, `new_lines`, `lines: list[DiffLine]`

- [ ] **Step 1: Write failing test for diff parsing**

```python
# apps/codesense-api-gateway/tests/test_diff.py
import pytest
from app.review.diff import parse_diff, FileDiff, DiffChunk, DiffLine

def test_parse_simple_diff():
    diff_text = """diff --git a/test.py b/test.py
index 1234567..abcdefg 100644
--- a/test.py
+++ b/test.py
@@ -1,3 +1,4 @@
 def hello():
+    print("world")
     return "hello"
"""
    result = parse_diff(diff_text)
    assert len(result) == 1
    assert result[0].filename == "test.py"
    assert len(result[0].chunks) == 1
    chunk = result[0].chunks[0]
    assert chunk.old_start == 1
    assert chunk.new_start == 1
    # Check added line
    added_lines = [l for l in chunk.lines if l.type == "add"]
    assert len(added_lines) == 1
    assert added_lines[0].content == '    print("world")'

def test_parse_deleted_file():
    diff_text = """diff --git a/old.py b/old.py
deleted file mode 100644
--- a/old.py
+++ /dev/null
@@ -1,2 +0,0 @@
-def unused():
-    pass
"""
    result = parse_diff(diff_text)
    assert len(result) == 1
    assert result[0].filename == "old.py"
    # All lines should be deletions
    for chunk in result[0].chunks:
        for line in chunk.lines:
            assert line.type == "delete"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/codesense-api-gateway && pytest tests/test_diff.py -v`
Expected: FAIL with "module not found"

- [ ] **Step 3: Implement diff parsing**

File: `apps/codesense-api-gateway/app/review/diff.py`
Parse unified diff format, handle: additions, deletions, context lines, file modes, binary files (skip), renames (detect similarity index)

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/codesense-api-gateway && pytest tests/test_diff.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/codesense-api-gateway/app/review/diff.py apps/codesense-api-gateway/tests/test_diff.py
git commit -m "feat(codesense): diff extraction and parsing"
```

---

### Task 3: LLM Review Worker (Celery Task)

**Files:**

- Create: `apps/codesense-worker/`
- Create: `apps/codesense-worker/worker_review/`
- Create: `apps/codesense-worker/worker_review/tasks.py`
- Create: `apps/codesense-worker/worker_review/llm.py`
- Create: `apps/codesense-worker/worker_review/prompts.py`
- Create: `apps/codesense-worker/worker_review/cache.py`
- Create: `apps/codesense-worker/tests/test_review_worker.py`
- Modify: `packages/python/shared/src/portfolio_shared/celery_app.py` (ensure worker can import)

**Interfaces:**

- Consumes: `portfolio_shared.celery_app.create_celery_app`, `portfolio_shared.redis.get_redis_pool`, `github.service.GitHubService`, `review.diff.parse_diff`
- Produces: `tasks.review_pull_request` (Celery task), `llm.analyze_diff()` returning `list[ReviewComment]`, `ReviewComment` with `file`, `line`, `side`, `severity`, `message`, `suggestion`, `confidence`

- [ ] **Step 1: Write failing test for LLM analysis**

```python
# apps/codesense-worker/tests/test_review_worker.py
import pytest
from unittest.mock import AsyncMock, patch
from worker_review.llm import analyze_diff
from worker_review.prompts import SYSTEM_PROMPT

@pytest.mark.asyncio
async def test_analyze_diff_returns_structured_comments():
    mock_response = '''
    [
        {"file": "test.py", "line": 10, "side": "RIGHT", "severity": "warning",
         "message": "Unused variable", "suggestion": "Remove or use", "confidence": 0.9}
    ]
    '''
    with patch('worker_review.llm.completion', return_value=mock_response):
        comments = await analyze_diff("def foo():\n    x = 1\n    return 2", "test.py", {})
        assert len(comments) == 1
        assert comments[0].file == "test.py"
        assert comments[0].line == 10
        assert comments[0].severity == "warning"

@pytest.mark.asyncio
async def test_analyze_diff_handles_invalid_json():
    with patch('worker_review.llm.completion', return_value="not json"):
        comments = await analyze_diff("code", "test.py", {})
        assert comments == []  # Should return empty, not crash
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/codesense-worker && pytest tests/test_review_worker.py -v`
Expected: FAIL with "module not found"

- [ ] **Step 3: Implement system prompt & few-shot examples**

File: `apps/codesense-worker/worker_review/prompts.py`
`SYSTEM_PROMPT` with role, context placeholders, output schema; `FEW_SHOT_EXAMPLES` per category (security, performance, style, bugs)

- [ ] **Step 4: Implement LLM client with structured output**

File: `apps/codesense-worker/worker_review/llm.py`
Use LiteLLM / Vercel AI SDK Python port; `analyze_diff(diff: str, filename: str, ruleset: dict) -> list[ReviewComment]`; parse JSON, validate schema, handle errors gracefully

- [ ] **Step 5: Implement Redis caching**

File: `apps/codesense-worker/worker_review/cache.py`
`get_cached_review(diff_hash: str, ruleset_version: str, model: str) -> list[ReviewComment] | None`
`set_cached_review(diff_hash: str, ruleset_version: str, model: str, comments: list[ReviewComment]) -> None`
TTL: 24 hours

- [ ] **Step 6: Implement Celery review task**

File: `apps/codesense-worker/worker_review/tasks.py`
`@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)`
`def review_pull_request(self, installation_id: int, pr_number: int, repo_owner: str, repo_name: str):`

- Fetch diff via GitHubService
- Parse diff
- For each file: check cache → analyze with LLM → cache result
- Post comments via GitHubService
- Publish progress to Redis Pub/Sub for WebSocket

- [ ] **Step 7: Run test to verify it passes**

Run: `cd apps/codesense-worker && pytest tests/test_review_worker.py -v`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add apps/codesense-worker/
git commit -m "feat(codesense): LLM review worker with caching and Celery task"
```

---

### Task 4: WebSocket Server for Real-Time Updates

**Files:**

- Create: `apps/codesense-websocket/`
- Create: `apps/codesense-websocket/websocket_server.py`
- Create: `apps/codesense-websocket/tests/test_websocket.py`

**Interfaces:**

- Consumes: `portfolio_shared.redis.get_redis_pool` (Pub/Sub), `portfolio_shared.config.Settings`
- Produces: WebSocket server on port 8001, handles `WS /ws/reviews/{review_id}` with subscription to `review:{review_id}` Redis channel

- [ ] **Step 1: Write failing test for WebSocket connection**

```python
# apps/codesense-websocket/tests/test_websocket.py
import pytest
import asyncio
from websocket_server import WebSocketServer

@pytest.mark.asyncio
async def test_websocket_subscribe_and_receive():
    server = WebSocketServer()
    await server.start()
    try:
        # Connect client
        import websockets
        async with websockets.connect("ws://localhost:8001/ws/reviews/123") as ws:
            # Publish to Redis channel
            import redis.asyncio as redis
            r = redis.Redis()
            await r.publish("review:123", '{"type": "comment_created", "comment": {"file": "test.py", "line": 10}}')
            # Receive message
            msg = await asyncio.wait_for(ws.recv(), timeout=1.0)
            assert "comment_created" in msg
    finally:
        await server.stop()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/codesense-websocket && pytest tests/test_websocket.py -v`
Expected: FAIL with "module not found"

- [ ] **Step 3: Implement WebSocket server with Redis Pub/Sub**

File: `apps/codesense-websocket/websocket_server.py`
Use `websockets` library; `WebSocketServer` class with `start()`, `stop()`, `handle_connection(ws, review_id)`; subscribe to Redis channel `review:{review_id}`; forward messages; handle reconnection with `last-event-id` query param

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/codesense-websocket && pytest tests/test_websocket.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/codesense-websocket/
git commit -m "feat(codesense): WebSocket server for real-time review updates"
```

---

### Task 5: React Diff Viewer with Inline Comments (Frontend)

**Files:**

- Create: `apps/codesense-web/`
- Create: `apps/codesense-web/src/components/DiffViewer.tsx`
- Create: `apps/codesense-web/src/components/ReviewSidebar.tsx`
- Create: `apps/codesense-web/src/components/RealTimeIndicator.tsx`
- Create: `apps/codesense-web/src/hooks/useReviewWebSocket.ts`
- Create: `apps/codesense-web/src/types/review.ts`
- Create: `apps/codesense-web/src/app/review/[reviewId]/page.tsx`
- Create: `apps/codesense-web/tests/DiffViewer.test.tsx`

**Interfaces:**

- Consumes: Shared UI components (`Button`, `Card`, `Badge`, `Avatar` from `packages/ui`), WebSocket endpoint `ws://localhost:8001/ws/reviews/{reviewId}`
- Produces: `DiffViewer` component (Monaco-based), `ReviewSidebar` (filterable comment tree), `RealTimeIndicator` (connection status)

- [ ] **Step 1: Write failing test for DiffViewer component**

```tsx
// apps/codesense-web/tests/DiffViewer.test.tsx
import { render, screen } from '@testing-library/react';
import { DiffViewer } from '@/components/DiffViewer';

const mockDiff = `diff --git a/test.py b/test.py
--- a/test.py
+++ b/test.py
@@ -1,3 +1,4 @@
 def hello():
+    print("world")
     return "hello"
`;

const mockComments = [
  {
    id: '1',
    file: 'test.py',
    line: 2,
    side: 'RIGHT',
    severity: 'warning',
    message: 'Unused variable',
    suggestion: 'Remove',
    confidence: 0.9,
  },
];

test('renders diff with inline comment', () => {
  render(<DiffViewer diff={mockDiff} comments={mockComments} />);
  expect(screen.getByText('print("world")')).toBeInTheDocument();
  expect(screen.getByText('Unused variable')).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/codesense-web && npm test -- tests/DiffViewer.test.tsx`
Expected: FAIL with "module not found"

- [ ] **Step 3: Set up Next.js project with shared UI**

File: `apps/codesense-web/package.json` — dependencies: `next`, `react`, `monaco-editor`, `@monaco-editor/react`, `ws`, shared UI from `packages/ui`

- [ ] **Step 4: Implement DiffViewer with Monaco Editor**

File: `apps/codesense-web/src/components/DiffViewer.tsx`
Use `@monaco-editor/react`; side-by-side or unified view; inline comment markers on gutter; click to expand comment thread; syntax highlighting

- [ ] **Step 5: Implement ReviewSidebar**

File: `apps/codesense-web/src/components/ReviewSidebar.tsx`
Filterable comment tree (by file, severity, author); status badges; accept/dismiss buttons for AI comments

- [ ] **Step 6: Implement WebSocket hook**

File: `apps/codesense-web/src/hooks/useReviewWebSocket.ts`
`useReviewWebSocket(reviewId: string)` — connects, handles reconnection with exponential backoff, `last-event-id` resume, returns `{ comments, status, connectionState }`

- [ ] **Step 7: Implement RealTimeIndicator**

File: `apps/codesense-web/src/components/RealTimeIndicator.tsx`
Shows connection status (connected/reconnecting/disconnected), live avatar stack for collaborators

- [ ] **Step 8: Implement review page**

File: `apps/codesense-web/src/app/review/[reviewId]/page.tsx`
Server component fetching review data; client components for DiffViewer, Sidebar, RealTimeIndicator

- [ ] **Step 9: Run test to verify it passes**

Run: `cd apps/codesense-web && npm test -- tests/DiffViewer.test.tsx`
Expected: PASS

- [ ] **Step 10: Commit**

```bash
git add apps/codesense-web/
git commit -m "feat(codesense): React diff viewer with inline comments and real-time updates"
```

---

### Task 6: API Gateway Review Endpoints

**Files:**

- Create: `apps/codesense-api-gateway/app/review/router.py`
- Create: `apps/codesense-api-gateway/app/review/models.py`
- Create: `apps/codesense-api-gateway/app/review/service.py`
- Create: `apps/codesense-api-gateway/tests/test_review_api.py`
- Modify: `apps/codesense-api-gateway/app/main.py` (register router)

**Interfaces:**

- Consumes: `portfolio_shared.database.get_db`, `github.service.GitHubService`, `review.diff.parse_diff`
- Produces: REST endpoints per spec (POST `/api/repos/:owner/:name/prs/:number/review`, GET `/api/reviews/:id`, GET `/api/reviews/:id/comments`, PATCH `/api/comments/:id`)

- [ ] **Step 1: Write failing test for review API**

```python
# apps/codesense-api-gateway/tests/test_review_api.py
import pytest
from fastapi.testclient import TestClient
from app.main import app

def test_trigger_review():
    client = TestClient(app)
    response = client.post("/api/repos/test/repo/prs/1/review")
    assert response.status_code == 202
    data = response.json()
    assert "review_id" in data

def test_get_review():
    client = TestClient(app)
    # First create a review
    response = client.get("/api/reviews/1")
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == 1
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/codesense-api-gateway && pytest tests/test_review_api.py -v`
Expected: FAIL with "router not found"

- [ ] **Step 3: Implement review models**

File: `apps/codesense-api-gateway/app/review/models.py`
SQLAlchemy models: `Review`, `ReviewComment`, `RuleSet`; Pydantic schemas for API

- [ ] **Step 4: Implement review service**

File: `apps/codesense-api-gateway/app/review/service.py`
`ReviewService` with methods: `create_review()`, `get_review()`, `get_comments()`, `update_comment()` (accept/dismiss)

- [ ] **Step 5: Implement review router**

File: `apps/codesense-api-gateway/app/review/router.py`
REST endpoints matching spec; trigger review queues Celery task

- [ ] **Step 6: Register router**

File: `apps/codesense-api-gateway/app/main.py`
Include review router

- [ ] **Step 7: Run test to verify it passes**

Run: `cd apps/codesense-api-gateway && pytest tests/test_review_api.py -v`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add apps/codesense-api-gateway/app/review/ apps/codesense-api-gateway/tests/test_review_api.py
git commit -m "feat(codesense): Review REST API endpoints"
```

---

### Task 7: Docker Compose Integration & E2E Test

**Files:**

- Modify: `docker-compose.yml` (add codesense-api-gateway, codesense-worker, codesense-websocket, codesense-web)
- Create: `apps/codesense-api-gateway/Dockerfile`
- Create: `apps/codesense-worker/Dockerfile`
- Create: `apps/codesense-websocket/Dockerfile`
- Create: `apps/codesense-web/Dockerfile`
- Create: `tests/e2e/test_codesense_flow.py`

**Interfaces:**

- Consumes: All previous tasks' services
- Produces: Working local stack via `docker compose up`

- [ ] **Step 1: Write failing E2E test**

```python
# tests/e2e/test_codesense_flow.py
import pytest
import httpx
import asyncio

@pytest.mark.asyncio
async def test_full_review_flow():
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # Trigger review
        resp = await client.post("/api/repos/test/repo/prs/1/review")
        assert resp.status_code == 202
        review_id = resp.json()["review_id"]
        # Poll for completion
        for _ in range(30):
            resp = await client.get(f"/api/reviews/{review_id}")
            if resp.json()["status"] == "complete":
                break
            await asyncio.sleep(1)
        assert resp.json()["status"] == "complete"
        # Check comments
        resp = await client.get(f"/api/reviews/{review_id}/comments")
        assert len(resp.json()) > 0
```

- [ ] **Step 2: Run test to verify it fails (services not running)**

Run: `pytest tests/e2e/test_codesense_flow.py -v`
Expected: FAIL with connection refused

- [ ] **Step 3: Create Dockerfiles for each service**

Files: `apps/codesense-*/Dockerfile` — multi-stage: builder → runner, copy shared packages

- [ ] **Step 4: Update docker-compose.yml**

Add services: `codesense-api-gateway` (port 8000), `codesense-worker`, `codesense-websocket` (port 8001), `codesense-web` (port 3000); depends on postgres, redis

- [ ] **Step 5: Run docker compose up**

Run: `docker compose up -d`
Wait for health checks

- [ ] **Step 6: Run E2E test to verify it passes**

Run: `pytest tests/e2e/test_codesense_flow.py -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add docker-compose.yml apps/codesense-*/Dockerfile tests/e2e/test_codesense_flow.py
git commit -m "feat(codesense): Docker Compose integration and E2E test"
```

---

### Task 8: GitHub Actions CI/CD for CodeSense

**Files:**

- Create: `.github/workflows/codesense-ci.yml`
- Create: `.github/workflows/codesense-cd.yml`

**Interfaces:**

- Consumes: All CodeSense services, shared packages
- Produces: CI pipeline (lint, typecheck, test, build), CD pipeline (docker push, deploy)

- [ ] **Step 1: Create CI workflow**

File: `.github/workflows/codesense-ci.yml`
Jobs: lint (ruff, eslint), typecheck (mypy, tsc), test (pytest, jest), build (docker)

- [ ] **Step 2: Create CD workflow**

File: `.github/workflows/codesense-cd.yml`
On merge to main: build & push docker images, deploy to staging/prod

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/codesense-*.yml
git commit -m "ci(codesense): GitHub Actions CI/CD pipelines"
```

---

### Task 9: Installation Wizard & RuleSet Editor (Frontend)

**Files:**

- Create: `apps/codesense-web/src/components/InstallationWizard.tsx`
- Create: `apps/codesense-web/src/components/RuleSetEditor.tsx`
- Create: `apps/codesense-web/src/app/install/page.tsx`
- Create: `apps/codesense-web/src/app/settings/rules/page.tsx`

**Interfaces:**

- Consumes: API endpoints for installations, repos, rulesets
- Produces: OAuth flow UI, repo selection, default rules config; drag-drop rule builder, prompt preview

- [ ] **Step 1: Write failing test for InstallationWizard**

```tsx
// apps/codesense-web/tests/InstallationWizard.test.tsx
test('renders OAuth button and repo selection', () => {
  render(<InstallationWizard />);
  expect(screen.getByText('Install CodeSense')).toBeInTheDocument();
});
```

- [ ] **Step 2-6: Implement components and pages** (similar pattern to Task 5)

- [ ] **Step 7: Commit**

```bash
git add apps/codesense-web/src/components/InstallationWizard.tsx apps/codesense-web/src/components/RuleSetEditor.tsx ...
git commit -m "feat(codesense): Installation wizard and RuleSet editor"
```

---

### Task 10: Analytics Dashboard (Frontend)

**Files:**

- Create: `apps/codesense-web/src/components/AnalyticsDashboard.tsx`
- Create: `apps/codesense-web/src/app/analytics/page.tsx`

**Interfaces:**

- Consumes: GET `/api/analytics/overview`
- Produces: Charts (Recharts) for cycle time, defect detection, AI accuracy; date range picker, export

- [ ] **Step 1-6: Implement** (similar pattern)

- [ ] **Step 7: Commit**

```bash
git add apps/codesense-web/src/components/AnalyticsDashboard.tsx apps/codesense-web/src/app/analytics/page.tsx
git commit -m "feat(codesense): Analytics dashboard"
```
