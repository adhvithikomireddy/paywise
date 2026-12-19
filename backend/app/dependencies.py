"""FastAPI dependency providers."""

import secrets
from typing import Optional

from fastapi import Depends, Header, HTTPException, status

from app.config import Settings, get_settings
from app.database import get_db


def require_api_key(
    x_api_key: Optional[str] = Header(default=None, alias="X-API-Key"),
    settings: Settings = Depends(get_settings),
) -> None:
    """Validate X-API-Key header against PAYWISE_API_KEY using constant-time comparison.

    If PAYWISE_API_KEY is empty (non-production only; production fails fast at startup),
    authentication is disabled.
    """
    expected = (settings.paywise_api_key or "").strip()
    if not expected:
        return
    if not x_api_key or not secrets.compare_digest(
        x_api_key.encode("utf-8"),
        expected.encode("utf-8"),
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API key.",
        )


__all__ = ["get_db", "get_settings", "require_api_key", "Settings"]
