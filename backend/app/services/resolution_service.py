"""Human reviewer resolution service with transaction safety and Hindsight retention outbox."""

from typing import Optional

from sqlalchemy.orm import Session, joinedload

from app.config import Settings
from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.resolution import Resolution
from app.schemas.resolution import ResolutionRequest
from app.services.hindsight_service import HindsightService
from app.utils.exceptions import ConflictError, NotFoundError
from app.utils.logger import get_logger

logger = get_logger(__name__)

OPEN_EXCEPTION_STATUSES = ("OPEN", "UNDER_REVIEW", "NEEDS_MORE_INFORMATION")

_DECISION_STATUS_MAP = {
    "approved": ("RESOLVED", "APPROVED"),
    "rejected": ("REJECTED", "REJECTED"),
    "needs_more_information": ("NEEDS_MORE_INFORMATION", "NEEDS_MORE_INFORMATION"),
}


def resolve_exception(
    db: Session,
    settings: Settings,
    *,
    exception_id: str,
    payload: ResolutionRequest,
    hindsight_service: Optional[HindsightService] = None,
) -> tuple[Resolution, InvoiceException, Invoice]:
    """Persist verified reviewer resolution in SQLite, update statuses, and retain in Hindsight."""
    exc = (
        db.query(InvoiceException)
        .options(joinedload(InvoiceException.invoice))
        .filter(InvoiceException.id == exception_id)
        .first()
    )
    if exc is None:
        raise NotFoundError(f"Exception '{exception_id}' was not found.")

    invoice = exc.invoice
    if invoice is None:
        raise NotFoundError(f"Associated invoice for exception '{exception_id}' was not found.")

    exc_status, inv_status = _DECISION_STATUS_MAP[payload.decision]

    try:
        # Atomically transition status only if exception is still in an open/re-resolvable state.
        # Prevents concurrent double-clicks from creating duplicate Resolution rows.
        updated_rows = (
            db.query(InvoiceException)
            .filter(
                InvoiceException.id == exception_id,
                InvoiceException.status.in_(OPEN_EXCEPTION_STATUSES),
            )
            .update({InvoiceException.status: exc_status}, synchronize_session=False)
        )
        if updated_rows == 0:
            db.rollback()
            raise ConflictError(
                f"Exception '{exception_id}' is already resolved or rejected and cannot be resolved again."
            )

        resolution = Resolution(
            exception_id=exc.id,
            decision=payload.decision,
            resolution_notes=payload.resolution_notes,
            actual_cause=payload.actual_cause,
            verification_status=payload.verification_status,
            reviewer_name=payload.reviewer_name,
            hindsight_retained=False,
            hindsight_status="PENDING",
        )
        db.add(resolution)

        # Update invoice status only if no other open/active exceptions remain when approving
        if payload.decision == "approved":
            other_open = (
                db.query(InvoiceException)
                .filter(
                    InvoiceException.invoice_id == invoice.id,
                    InvoiceException.id != exc.id,
                    InvoiceException.status.in_(OPEN_EXCEPTION_STATUSES),
                )
                .count()
            )
            invoice.status = "NEEDS_REVIEW" if other_open > 0 else inv_status
        else:
            invoice.status = inv_status

        # Commit SQLite decision first so human decision is never lost if Hindsight fails
        db.commit()
        db.refresh(resolution)
        db.refresh(exc)
        db.refresh(invoice)
    except ConflictError:
        raise
    except Exception:
        db.rollback()
        logger.exception("Failed to persist resolution for exception %s", exception_id)
        raise

    # Attempt Hindsight memory retention after durable SQLite commit
    hs = hindsight_service or HindsightService(settings)
    retention = hs.retain_verified_resolution(
        resolution=resolution,
        exception=exc,
        invoice=invoice,
    )

    try:
        resolution.hindsight_retained = retention.success
        resolution.hindsight_status = retention.status
        resolution.hindsight_error = retention.error
        db.commit()
        db.refresh(resolution)
    except Exception:
        db.rollback()
        logger.warning("Failed to update Hindsight retention metadata on resolution %s", resolution.id)

    return resolution, exc, invoice


def retry_pending_retentions(
    db: Session,
    settings: Settings,
    hindsight_service: Optional[HindsightService] = None,
) -> int:
    """Retry any FAILED or PENDING Hindsight retentions (outbox pattern)."""
    hs = hindsight_service or HindsightService(settings)
    pending = (
        db.query(Resolution)
        .options(joinedload(Resolution.exception).joinedload(InvoiceException.invoice))
        .filter(Resolution.hindsight_status.in_(["PENDING", "FAILED"]))
        .all()
    )
    succeeded = 0
    for res in pending:
        if not res.exception or not res.exception.invoice:
            continue
        retention = hs.retain_verified_resolution(
            resolution=res,
            exception=res.exception,
            invoice=res.exception.invoice,
        )
        res.hindsight_retained = retention.success
        res.hindsight_status = retention.status
        res.hindsight_error = retention.error
        if retention.success:
            succeeded += 1
    db.commit()
    return succeeded
