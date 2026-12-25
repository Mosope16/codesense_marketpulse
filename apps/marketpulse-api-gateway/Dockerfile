FROM python:3.12-slim AS builder

WORKDIR /app
RUN pip install --no-cache-dir uv
COPY packages/python/shared /app/packages/python/shared
COPY apps/marketpulse-api-gateway/pyproject.toml .
COPY apps/marketpulse-api-gateway/app ./app
RUN uv venv && uv pip install -e /app/packages/python/shared && uv pip install -e /app

FROM python:3.12-slim AS runner
WORKDIR /app
RUN groupadd -r appuser && useradd -r -g appuser appuser
COPY --from=builder /app/.venv /app/.venv
COPY --from=builder /app/packages/python/shared /app/packages/python/shared
COPY --from=builder /app/app ./app
ENV PATH="/app/.venv/bin:$PATH"
RUN chown -R appuser:appuser /app
USER appuser
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8002"]
