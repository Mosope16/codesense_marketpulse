# apps/codesense-websocket/Dockerfile
# Multi-stage build for WebSocket Server

# Builder stage
FROM python:3.12-slim AS builder

WORKDIR /app

# Install uv for fast package installation
RUN pip install --no-cache-dir uv

# Copy shared package first
COPY packages/python/shared /app/packages/python/shared

# Copy dependency files
COPY apps/codesense-websocket/pyproject.toml apps/codesense-websocket/uv.lock ./

# Create virtual environment
RUN uv venv

# Install shared package first
RUN uv pip install -e /app/packages/python/shared

# Install dependencies
RUN uv export --frozen --no-dev --no-editable > requirements.txt && uv pip install --no-deps -r requirements.txt

# Copy application code
COPY apps/codesense-websocket/websocket_server.py ./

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
COPY --from=builder /app/websocket_server.py ./

# Set PATH to use venv
ENV PATH="/app/.venv/bin:$PATH"

# Change ownership
RUN chown -R appuser:appuser /app

USER appuser

# Expose port
EXPOSE 8001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python -c "import asyncio; import websockets; asyncio.run(asyncio.wait_for(websockets.connect('ws://localhost:8001/health'), timeout=5))" || exit 1

# Run application
CMD ["python", "websocket_server.py"]