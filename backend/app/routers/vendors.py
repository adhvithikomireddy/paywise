"""Vendors router exposing GET /api/vendors/{id}/history."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.schemas.vendor import VendorHistoryResponse
from app.services.hindsight_service import HindsightService
from app.services.vendor_service import get_vendor_history

router = APIRouter(prefix="/api/vendors", tags=["Vendors"])


def get_hindsight_service(settings: Settings = Depends(get_settings)) -> HindsightService:
    """Dependency provider for HindsightService (overridable in tests)."""
    return HindsightService(settings=settings)


@router.get("/{vendor_id}/history", response_model=VendorHistoryResponse)
def read_vendor_history(
    vendor_id: str,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    hindsight_service: HindsightService = Depends(get_hindsight_service),
):
    """Return vendor details, historical invoices, exceptions, resolutions, risk, and memories."""
    return get_vendor_history(
        db=db,
        settings=settings,
        vendor_id=vendor_id,
        hindsight_service=hindsight_service,
    )
