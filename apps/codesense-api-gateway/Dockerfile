# apps/codesense-api-gateway/Dockerfile
# Multi-stage build for API Gateway

# Builder stage
FROM python:3.12-slim AS builder

WORKDIR /app

# Install uv for fast package installation
RUN pip install --no-cache-dir uv

# Copy shared package first
COPY packages/python/shared /app/packages/python/shared

# Copy dependency files
COPY apps/codesense-api-gateway/pyproject.toml apps/codesense-api-gateway/uv.lock ./

# Create virtual environment
RUN uv venv

# Install shared package first
RUN uv pip install -e /app/packages/python/shared

# Install dependencies
RUN uv export --frozen --no-dev --no-editable > requirements.txt && uv pip install --no-deps -r requirements.txt

# Copy application code
COPY apps/codesense-api-gateway/app ./app

# Runner stage
FROM python:3.12-slim AS runner

WORKDIR /app

# Install curl for health check
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*

# Create non-root user
RUN groupadd -r appuser && useradd -r -g appuser appuser

# Copy installed packages from builder
COPY --from=builder /app/.venv /app/.venv

# Copy shared package
COPY --from=builder /app/packages/python/shared /app/packages/python/shared

# Copy application code
COPY --from=builder /app/app ./app

# Set PATH to use venv
ENV PATH="/app/.venv/bin:$PATH"

# Change ownership
RUN chown -R appuser:appuser /app

USER appuser

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

# Run application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]