"""Health check router."""

import time
from typing import Any, Dict

from fastapi import APIRouter, Depends, Query
from groq import Groq
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.dependencies import require_api_key
from app.integrations.hindsight_client import build_hindsight_adapter

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check() -> dict[str, str]:
    """Return service health status."""
    return {
        "status": "healthy",
        "service": "PayWise AI Backend",
    }


@router.get("/health/details", dependencies=[Depends(require_api_key)])
def detailed_health_check(
    live: bool = Query(default=False, description="When true, probe external Groq and Hindsight APIs."),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    """Return separated health status for Application, Database, Groq, and Hindsight."""
    # 1. Database health
    db_start = time.perf_counter()
    try:
        db.execute(text("SELECT 1"))
        db_health: Dict[str, Any] = {
            "status": "healthy",
            "configured": True,
            "latencyMs": round((time.perf_counter() - db_start) * 1000, 2),
        }
    except Exception as exc:
        db_health = {
            "status": "unhealthy",
            "configured": True,
            "detail": type(exc).__name__,
            "latencyMs": round((time.perf_counter() - db_start) * 1000, 2),
        }

    # 2. Groq health
    groq_configured = bool(settings.groq_api_key and settings.groq_api_key.strip())
    if not groq_configured:
        groq_health: Dict[str, Any] = {
            "status": "not_configured",
            "configured": False,
            "model": settings.groq_model,
        }
    elif not live:
        groq_health = {
            "status": "configured",
            "configured": True,
            "model": settings.groq_model,
        }
    else:
        g_start = time.perf_counter()
        try:
            Groq(api_key=settings.groq_api_key.strip(), timeout=5.0, max_retries=0).models.list()
            groq_health = {
                "status": "healthy",
                "configured": True,
                "model": settings.groq_model,
                "latencyMs": round((time.perf_counter() - g_start) * 1000, 2),
            }
        except Exception as exc:
            groq_health = {
                "status": "unhealthy",
                "configured": True,
                "model": settings.groq_model,
                "detail": type(exc).__name__,
                "latencyMs": round((time.perf_counter() - g_start) * 1000, 2),
            }

    # 3. Hindsight health
    hs_adapter = build_hindsight_adapter(settings)
    if hs_adapter.provider_name == "disabled":
        hs_health: Dict[str, Any] = {
            "status": "disabled",
            "configured": False,
            "provider": "disabled",
        }
    elif not live:
        hs_health = {
            "status": "configured",
            "configured": True,
            "provider": hs_adapter.provider_name,
            "baseUrl": settings.hindsight_base_url,
        }
    else:
        hs_health = hs_adapter.check_health()

    overall = "healthy" if db_health["status"] == "healthy" else "degraded"
    return {
        "status": overall,
        "service": settings.app_name,
        "environment": settings.app_env,
        "components": {
            "application": {"status": "healthy", "configured": True},
            "database": db_health,
            "groq": groq_health,
            "hindsight": hs_health,
        },
    }
