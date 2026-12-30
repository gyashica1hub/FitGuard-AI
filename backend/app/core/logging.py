"""Structured logging configuration for FitGuard AI."""

import logging
import sys


def configure_logging(level: str = "INFO") -> None:
    """Configure root logging with consistent ISO timestamps."""
    resolved_level = getattr(logging, level.upper(), logging.INFO)
    logging.basicConfig(
        level=resolved_level,
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S%z",
        stream=sys.stdout,
        force=True,
    )
    logging.getLogger("uvicorn.access").setLevel(resolved_level)
