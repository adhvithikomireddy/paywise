"""Exceptions API router."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.schemas.exception import ExceptionDetailResponse, ExceptionListResponse
from app.schemas.resolution import ResolutionRequest, ResolutionResponse
from app.services.exception_service import get_exception_by_id, list_exceptions
from app.services.hindsight_service import HindsightService
from app.services.resolution_service import resolve_exception
from app.utils.exceptions import NotFoundError
from app.utils.response_formatter import (
    serialize_exception,
    serialize_invoice,
    serialize_resolution,
    serialize_vendor,
)

router = APIRouter(prefix="/api/exceptions", tags=["Exceptions"])


def get_hindsight_service(settings: Settings = Depends(get_settings)) -> HindsightService:
    """Dependency provider for HindsightService (overridable in tests)."""
    return HindsightService(settings=settings)


@router.get("", response_model=ExceptionListResponse)
def get_exceptions(
    status: Optional[str] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    """Return paginated exceptions with optional status, severity, and category filters."""
    records, total = list_exceptions(
        db,
        status=status,
        severity=severity,
        category=category,
        limit=limit,
        offset=offset,
    )
    items = [serialize_exception(exc, include_invoice_fields=True) for exc in records]
    return {"items": items, "total": total}


@router.get("/{exception_id}", response_model=ExceptionDetailResponse)
def get_exception_detail(exception_id: str, db: Session = Depends(get_db)):
    """Return detailed exception view including invoice, vendor, PO discrepancy, and resolutions."""
    exc = get_exception_by_id(db, exception_id)
    if exc is None:
        raise NotFoundError(f"Exception '{exception_id}' was not found.")

    inv = exc.invoice
    return {
        "id": exc.id,
        "exceptionCategory": exc.exception_category,
        "exceptionSeverity": exc.exception_severity,
        "exceptionSummary": exc.exception_summary,
        "status": exc.status,
        "details": exc.details,
        "createdAt": exc.created_at,
        "updatedAt": exc.updated_at,
        "invoice": serialize_invoice(inv, include_details=True),
        "vendor": serialize_vendor(inv.vendor) if inv else None,
        "poDiscrepancy": inv.po_comparison or {"details": exc.details},
        "resolutions": [serialize_resolution(r) for r in (exc.resolutions or [])],
    }


@router.post("/{exception_id}/resolve", response_model=ResolutionResponse)
def resolve_exception_endpoint(
    exception_id: str,
    payload: ResolutionRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    hindsight_service: HindsightService = Depends(get_hindsight_service),
):
    """Record a verified human reviewer decision and retain it in Hindsight."""
    # TODO: Populate payload.reviewer_name from the authenticated user identity when user auth is added.
    resolution, exc, invoice = resolve_exception(
        db=db,
        settings=settings,
        exception_id=exception_id,
        payload=payload,
        hindsight_service=hindsight_service,
    )
    return {
        "id": resolution.id,
        "exceptionId": exc.id,
        "invoiceId": invoice.id,
        "decision": resolution.decision,
        "exceptionStatus": exc.status,
        "invoiceStatus": invoice.status,
        "resolutionNotes": resolution.resolution_notes,
        "actualCause": resolution.actual_cause,
        "verificationStatus": resolution.verification_status,
        "reviewerName": resolution.reviewer_name,
        "hindsightRetained": resolution.hindsight_retained,
        "hindsightStatus": resolution.hindsight_status,
        "hindsightError": resolution.hindsight_error,
        "createdAt": resolution.created_at,
    }
