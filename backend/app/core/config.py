"""Environment-driven application settings using Pydantic v2."""

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve repository root `.env` so running from either repo root or `backend/` works.
REPO_ROOT = Path(__file__).resolve().parents[3]
ENV_FILE = REPO_ROOT / ".env"
DEFAULT_SQLITE_PATH = (REPO_ROOT / "data" / "processed" / "fitguard_dev.db").as_posix()


class Settings(BaseSettings):
    """Typed application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE) if ENV_FILE.exists() else None,
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "FitGuard AI"
    app_version: str = "0.3.0"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"

    market_currency: str = "INR"
    market_locale: str = "en-IN"
    demo_mode_enabled: bool = True

    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Zero-setup local SQLite default; set DATABASE_URL in `.env` for PostgreSQL.
    database_url: str = f"sqlite:///{DEFAULT_SQLITE_PATH}"
    copilot_database_url: str | None = None

    @field_validator("database_url", "copilot_database_url", mode="before")
    @classmethod
    def _normalize_postgres_driver(cls, value: str | None) -> str | None:
        """Rewrite plain postgres:// or postgresql:// URLs to use installed psycopg v3."""
        if not value or not isinstance(value, str):
            return value
        if value.startswith("postgres://"):
            return "postgresql+psycopg://" + value[len("postgres://") :]
        if value.startswith("postgresql://"):
            return "postgresql+psycopg://" + value[len("postgresql://") :]
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins cleanly."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    """Return cached settings singleton."""
    return Settings()
