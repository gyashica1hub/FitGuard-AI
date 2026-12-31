"""SQLAlchemy 2.0 engine and session management."""

import logging
from collections.abc import Generator
from pathlib import Path

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """Declarative base for all ORM models."""


settings = get_settings()

connect_args: dict[str, object] = {}
is_sqlite = settings.database_url.startswith("sqlite")
if is_sqlite:
    connect_args["check_same_thread"] = False
    raw_path = settings.database_url.replace("sqlite:///", "", 1)
    if raw_path and raw_path != ":memory:":
        Path(raw_path).parent.mkdir(parents=True, exist_ok=True)
else:
    # Keep localhost health checks snappy; allow cold-start time for managed cloud PostgreSQL
    # (e.g., Neon serverless over TLS).
    is_local_pg = any(h in settings.database_url for h in ("localhost", "127.0.0.1", "::1"))
    connect_args["connect_timeout"] = 1 if is_local_pg else 10

engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    future=True,
    connect_args=connect_args,
)

if is_sqlite:

    @event.listens_for(engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, class_=Session)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request and always close cleanly."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_connection() -> tuple[str, str | None]:
    """Verify database reachability without raising unhandled startup errors.

    Returns a tuple of `(status, detail)` where status is `'connected'` or `'unavailable'`.
    """
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return "connected", None
    except Exception as exc:
        logger.warning("Database connectivity check failed: %s", type(exc).__name__)
        return "unavailable", f"{type(exc).__name__}: database not reachable"
