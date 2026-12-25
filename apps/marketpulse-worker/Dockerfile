FROM python:3.12-slim AS builder

WORKDIR /app
RUN pip install --no-cache-dir uv
COPY packages/python/shared /app/packages/python/shared
COPY apps/marketpulse-worker/pyproject.toml .
COPY apps/marketpulse-worker/worker_ingestion ./worker_ingestion
COPY apps/marketpulse-worker/worker_insights ./worker_insights
COPY apps/marketpulse-worker/worker_scenarios ./worker_scenarios
COPY apps/marketpulse-api-gateway/app ./app
RUN uv venv && uv pip install -e /app/packages/python/shared && uv pip install -e /app

FROM python:3.12-slim AS runner
WORKDIR /app
RUN groupadd -r appuser && useradd -r -g appuser appuser
COPY --from=builder /app/.venv /app/.venv
COPY --from=builder /app/packages/python/shared /app/packages/python/shared
COPY --from=builder /app/worker_ingestion ./worker_ingestion
COPY --from=builder /app/worker_insights ./worker_insights
COPY --from=builder /app/worker_scenarios ./worker_scenarios
COPY --from=builder /app/app ./app
ENV PATH="/app/.venv/bin:$PATH"
RUN chown -R appuser:appuser /app
USER appuser
CMD ["celery", "-A", "worker_ingestion.tasks", "worker", "--include=worker_ingestion.tasks,worker_insights.tasks,worker_scenarios.tasks", "--loglevel=info", "--concurrency=4"]
