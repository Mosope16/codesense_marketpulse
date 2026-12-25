# apps/codesense-worker/Dockerfile
# Multi-stage build for Review Worker

# Builder stage
FROM python:3.12-slim AS builder

WORKDIR /app

# Install uv for fast package installation
RUN pip install --no-cache-dir uv

# Copy shared package first
COPY packages/python/shared /app/packages/python/shared

# Copy dependency files
COPY apps/codesense-worker/pyproject.toml apps/codesense-worker/uv.lock ./

# Create virtual environment
RUN uv venv

# Install shared package first
RUN uv pip install -e /app/packages/python/shared

# Install dependencies
RUN uv export --frozen --no-dev --no-editable > requirements.txt && uv pip install --no-deps -r requirements.txt

# Copy application code
COPY apps/codesense-worker/worker_review ./worker_review
COPY apps/codesense-api-gateway/app ./app

# Runner stage
FROM python:3.12-slim AS runner

WORKDIR /app

# Create non-root user
RUN groupadd -r appuser && useradd -r -g appuser appuser

# Copy installed packages from builder
COPY --from=builder /app/.venv /app/.venv

# Copy shared package
COPY --from=builder /app/packages/python/shared /app/packages/python/shared

# Copy application code
COPY --from=builder /app/worker_review ./worker_review
COPY --from=builder /app/app ./app

# Set PATH to use venv
ENV PATH="/app/.venv/bin:$PATH"

# Change ownership
RUN chown -R appuser:appuser /app

USER appuser

# Run Celery worker
CMD ["celery", "-A", "worker_review.tasks", "worker", "--loglevel=info", "--concurrency=4"]