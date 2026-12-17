"""Invoices API router."""

from typing import Optional

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.schemas.invoice import InvoiceListResponse, InvoiceResponse
from app.services.invoice_service import get_invoice_by_id, list_invoices, process_uploaded_invoice
from app.utils.exceptions import NotFoundError
from app.utils.response_formatter import serialize_invoice

router = APIRouter(prefix="/api/invoices", tags=["Invoices"])


@router.post("/upload", response_model=InvoiceResponse)
async def upload_invoice(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    """Upload and extract a supplier PDF invoice, match its PO, and persist results."""
    content = await file.read()
    invoice = await run_in_threadpool(
        process_uploaded_invoice,
        db=db,
        settings=settings,
        file_bytes=content,
        filename=file.filename,
        content_type=file.content_type,
    )
    return serialize_invoice(invoice, include_details=True)


@router.get("", response_model=InvoiceListResponse)
def get_invoices(
    status: Optional[str] = Query(default=None),
    vendor_id: Optional[str] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    """Return all stored invoices with optional status, vendor_id, and risk_level filters."""
    invoices = list_invoices(db, status=status, vendor_id=vendor_id, risk_level=risk_level)
    items = [serialize_invoice(inv, include_details=False) for inv in invoices]
    return {"items": items, "total": len(items)}


@router.get("/{invoice_id}", response_model=InvoiceResponse)
def get_invoice(invoice_id: str, db: Session = Depends(get_db)):
    """Return complete invoice details including line items, PO comparison, exceptions, and AI analysis."""
    invoice = get_invoice_by_id(db, invoice_id)
    if invoice is None:
        raise NotFoundError(f"Invoice '{invoice_id}' was not found.")
    return serialize_invoice(invoice, include_details=True)
