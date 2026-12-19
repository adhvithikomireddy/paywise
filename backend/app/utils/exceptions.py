"""Domain and HTTP exception classes for PayWise AI Backend."""

from typing import Any, Dict, Optional


class PayWiseError(Exception):
    """Base exception for application errors mapped to structured HTTP responses."""

    status_code: int = 400
    error_code: str = "PAYWISE_ERROR"

    def __init__(
        self,
        message: str,
        *,
        status_code: Optional[int] = None,
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        if error_code is not None:
            self.error_code = error_code
        self.details = details or {}


class NotFoundError(PayWiseError):
    status_code = 404
    error_code = "NOT_FOUND"


class ValidationError(PayWiseError):
    status_code = 422
    error_code = "VALIDATION_ERROR"


class FileValidationError(PayWiseError):
    status_code = 400
    error_code = "INVALID_FILE"


class FileTooLargeError(PayWiseError):
    status_code = 413
    error_code = "FILE_TOO_LARGE"


class ExtractionError(PayWiseError):
    status_code = 422
    error_code = "EXTRACTION_FAILED"


class ConflictError(PayWiseError):
    status_code = 409
    error_code = "CONFLICT"


class DuplicateInvoiceError(PayWiseError):
    status_code = 409
    error_code = "DUPLICATE_INVOICE"


class ExternalServiceError(PayWiseError):
    status_code = 502
    error_code = "EXTERNAL_SERVICE_ERROR"
