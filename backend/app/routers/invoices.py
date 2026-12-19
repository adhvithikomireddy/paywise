"""Invoices API router."""

from typing import Optional

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.schemas.invoice import InvoiceListResponse, InvoiceResponse
from app.services.invoice_service import get_invoice_by_id, list_invoices, process_uploaded_invoice
from app.utils.exceptions import FileTooLargeError, NotFoundError
from app.utils.file_validator import read_upload_bytes_limited
from app.utils.response_formatter import serialize_invoice

router = APIRouter(prefix="/api/invoices", tags=["Invoices"])

_MULTIPART_OVERHEAD_ALLOWANCE_BYTES = 64 * 1024


@router.post("/upload", response_model=InvoiceResponse)
async def upload_invoice(
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    """Upload and extract a supplier PDF invoice, match its PO, and persist results."""
    content_length_header = request.headers.get("content-length")
    if content_length_header:
        try:
            content_length = int(content_length_header)
        except ValueError:
            content_length = 0
        if content_length > settings.max_upload_size_bytes + _MULTIPART_OVERHEAD_ALLOWANCE_BYTES:
            max_mb = round(settings.max_upload_size_bytes / (1024 * 1024), 2)
            raise FileTooLargeError(f"File exceeds maximum allowed size of {max_mb} MB.")

    content = await read_upload_bytes_limited(file, settings.max_upload_size_bytes)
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
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    """Return paginated invoices with optional status, vendor_id, and risk_level filters."""
    invoices, total = list_invoices(
        db,
        status=status,
        vendor_id=vendor_id,
        risk_level=risk_level,
        limit=limit,
        offset=offset,
    )
    items = [serialize_invoice(inv, include_details=False) for inv in invoices]
    return {"items": items, "total": total}


@router.get("/{invoice_id}", response_model=InvoiceResponse)
def get_invoice(invoice_id: str, db: Session = Depends(get_db)):
    """Return complete invoice details including line items, PO comparison, exceptions, and AI analysis."""
    invoice = get_invoice_by_id(db, invoice_id)
    if invoice is None:
        raise NotFoundError(f"Invoice '{invoice_id}' was not found.")
    return serialize_invoice(invoice, include_details=True)
