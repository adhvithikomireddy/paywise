"""Environment configuration and secret-safe structured logging for PayWise AI."""

from __future__ import annotations

import json
import logging
import re
from functools import lru_cache
from typing import Optional

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


_SECRET_PATTERN = re.compile(
    r"(gsk_[A-Za-z0-9_\-]+|hs_[A-Za-z0-9_\-]+|Bearer\s+[A-Za-z0-9_\-\.]+)",
    re.IGNORECASE,
)


def redact_secrets(text: str) -> str:
    """Mask known secret token patterns before writing any log message."""
    if not text:
        return text
    return _SECRET_PATTERN.sub("[REDACTED]", text)


class RedactingJsonFormatter(logging.Formatter):
    """Structured JSON log formatter that redacts credentials."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z"),
            "level": record.levelname,
            "logger": record.name,
            "message": redact_secrets(record.getMessage()),
        }
        if record.exc_info:
            payload["exception"] = redact_secrets(self.formatException(record.exc_info))
        return json.dumps(payload, ensure_ascii=False)


def configure_logging(level: str = "INFO") -> logging.Logger:
    """Configure root PayWise AI structured logger safely."""
    logger = logging.getLogger("paywise")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(RedactingJsonFormatter())
        logger.addHandler(handler)
    logger.setLevel(getattr(logging, level.upper(), logging.INFO))
    logger.propagate = False
    return logger


class AgentSettings(BaseSettings):
    """Runtime settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Groq LLM configuration
    groq_api_key: Optional[str] = Field(default=None, alias="GROQ_API_KEY")
    groq_model: str = Field(default="openai/gpt-oss-120b", alias="GROQ_MODEL")
    groq_timeout_seconds: float = Field(default=25.0, alias="GROQ_TIMEOUT_SECONDS")
    groq_max_retries: int = Field(default=3, alias="GROQ_MAX_RETRIES")

    # Hindsight memory configuration (both https://api.hindsight.ai and https://api.hindsight.vectorize.io are active)
    hindsight_api_key: Optional[str] = Field(default=None, alias="HINDSIGHT_API_KEY")
    hindsight_base_url: Optional[str] = Field(
        default="https://api.hindsight.ai",
        alias="HINDSIGHT_BASE_URL",
    )
    hindsight_timeout_seconds: float = Field(default=15.0, alias="HINDSIGHT_TIMEOUT_SECONDS")
    hindsight_max_attempts: int = Field(default=3, alias="HINDSIGHT_MAX_ATTEMPTS")

    # Shared backend database (owned by Member 3; inspected for health checks)
    database_url: Optional[str] = Field(default=None, alias="DATABASE_URL")

    # Risk thresholds (0-low_max: LOW, low_max+1-medium_max: MEDIUM, >medium_max: HIGH)
    risk_low_max: int = Field(default=30, ge=0, le=98, alias="RISK_LOW_MAX")
    risk_medium_max: int = Field(default=60, ge=1, le=99, alias="RISK_MEDIUM_MAX")
    default_approval_threshold: float = Field(default=10000.0, ge=0.0, alias="DEFAULT_APPROVAL_THRESHOLD")
    po_amount_tolerance_pct: float = Field(default=0.01, ge=0.0, alias="PO_AMOUNT_TOLERANCE_PCT")

    # Logging
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")


@lru_cache(maxsize=1)
def get_settings() -> AgentSettings:
    """Return cached AgentSettings instance."""
    settings = AgentSettings()
    configure_logging(settings.log_level)
    return settings


def reset_settings_cache() -> None:
    """Clear cached settings (useful in tests when env vars change)."""
    get_settings.cache_clear()
