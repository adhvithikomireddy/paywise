"""Application configuration managed via Pydantic Settings."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Typed application settings loaded from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    app_name: str = "PayWise AI Backend"
    app_env: str = "development"
    debug: bool = False
    log_level: str = "INFO"

    # Database
    database_url: str = f"sqlite:///{(BASE_DIR / 'paywise.db').as_posix()}"

    # Groq AI
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_timeout_seconds: float = 20.0
    groq_max_retries: int = 2

    # Hindsight Long-Term Memory
    hindsight_api_key: str = ""
    hindsight_base_url: str = ""
    hindsight_enabled: bool = False
    hindsight_timeout_seconds: float = 10.0

    # OCR
    ocr_provider: str = "none"
    tesseract_cmd: str = ""

    # Upload & Security
    paywise_api_key: str = ""
    max_upload_size_mb: int = Field(default=10, ge=1, le=100)
    upload_dir: str = str(BASE_DIR / "app" / "uploads")

    # CORS
    cors_origins: str = "http://localhost:5173"

    # Matching & Risk Tolerances
    price_tolerance_pct: float = Field(default=2.0, ge=0.0)
    quantity_tolerance_pct: float = Field(default=0.0, ge=0.0)
    amount_tolerance_pct: float = Field(default=1.0, ge=0.0)
    risk_low_max: int = Field(default=30, ge=0, le=98)
    risk_medium_max: int = Field(default=60, ge=1, le=99)
    default_approval_threshold: float = Field(default=10000.0, ge=0.0)

    @property
    def cors_origin_list(self) -> List[str]:
        """Parse comma-separated CORS origins into a clean list."""
        origins = [item.strip() for item in self.cors_origins.split(",") if item.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def max_upload_size_bytes(self) -> int:
        """Maximum allowed upload size in bytes."""
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def resolved_upload_dir(self) -> Path:
        """Return an absolute Path for invoice PDF uploads."""
        path = Path(self.upload_dir)
        if not path.is_absolute():
            path = BASE_DIR / path
        path.mkdir(parents=True, exist_ok=True)
        return path.resolve()


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
