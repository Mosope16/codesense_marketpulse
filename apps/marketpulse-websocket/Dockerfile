FROM python:3.12-slim AS builder

WORKDIR /app
RUN pip install --no-cache-dir uv
COPY packages/python/shared /app/packages/python/shared
COPY apps/marketpulse-websocket/pyproject.toml .
COPY apps/marketpulse-websocket/websocket_server.py apps/marketpulse-websocket/portfolio_broadcaster.py ./
RUN uv venv && uv pip install -e /app/packages/python/shared && uv pip install -e /app

FROM python:3.12-slim AS runner
WORKDIR /app
RUN groupadd -r appuser && useradd -r -g appuser appuser
COPY --from=builder /app/.venv /app/.venv
COPY --from=builder /app/packages/python/shared /app/packages/python/shared
COPY --from=builder /app/websocket_server.py /app/websocket_server.py
COPY --from=builder /app/portfolio_broadcaster.py /app/portfolio_broadcaster.py
ENV PATH="/app/.venv/bin:$PATH"
RUN chown -R appuser:appuser /app
USER appuser
CMD ["python", "websocket_server.py"]
