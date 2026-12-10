# docker/backend.Dockerfile
FROM debian:bookworm-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
COPY --from=ghcr.io/astral-sh/uv:latest /uvx /usr/local/bin/uvx

RUN uv python install 3.13

WORKDIR /app

# Copy and install the core library first (layer caching)
COPY packages/indian-market-lib/ /app/packages/indian-market-lib/

# Copy backend dependency files
COPY backend/pyproject.toml backend/uv.lock* /app/backend/

WORKDIR /app/backend

# Install dependencies
RUN uv sync --frozen --no-dev --no-install-project 2>/dev/null || uv sync --no-dev --no-install-project

COPY backend/src/ ./src/
COPY backend/alembic.ini ./
COPY backend/migrations/ ./migrations/
COPY docker/entrypoint.py ./entrypoint.py
# Install project
RUN uv sync --frozen --no-dev 2>/dev/null || uv sync --no-dev

ENV PYTHONPATH=/app/backend/src
RUN mkdir -p /app/backend/data

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
    CMD uv run python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/api/health')" || exit 1

CMD ["uv", "run", "python", "entrypoint.py"]
