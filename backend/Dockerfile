FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Copy backend package, scripts, and SQL views (build context = repo root)
COPY backend/pyproject.toml /app/backend/pyproject.toml
COPY backend/app /app/backend/app
COPY backend/alembic.ini /app/backend/alembic.ini
COPY backend/alembic /app/backend/alembic
COPY backend/scripts /app/backend/scripts
COPY backend/start.sh /app/backend/start.sh
COPY scripts /app/scripts
COPY database /app/database

RUN pip install --upgrade pip && pip install /app/backend \
    && chmod +x /app/backend/start.sh \
    && mkdir -p /app/data/processed /app/experiments/artifacts /app/reports

# Run as non-root user for container security
RUN useradd --create-home --shell /bin/bash appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD python -c "import os, urllib.request; port = os.getenv('PORT', '8000'); urllib.request.urlopen(f'http://127.0.0.1:{port}/api/v1/health')" || exit 1

CMD ["/app/backend/start.sh"]
