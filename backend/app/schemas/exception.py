"""Pydantic schemas for AP exceptions."""

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ExceptionResponse(BaseModel):
    """Frontend-compatible camelCase exception record."""

    id: str
    invoiceId: str
    invoiceNumber: Optional[str] = None
    vendorId: Optional[str] = None
    vendorName: Optional[str] = None
    amount: Optional[float] = None
    poAmount: Optional[float] = None
    poNumber: Optional[str] = None
    currency: str = "USD"
    riskScore: Optional[int] = None
    riskLevel: Optional[str] = None
    exceptionCategory: str
    exceptionSeverity: str
    exceptionSummary: str
    status: str
    details: Optional[Dict[str, Any]] = None
    createdAt: datetime
    updatedAt: datetime


class ExceptionListResponse(BaseModel):
    """Collection wrapper for listing exceptions."""

    items: List[ExceptionResponse]
    total: int


class ExceptionDetailResponse(BaseModel):
    """Detailed exception view including invoice, vendor, PO discrepancy, and resolutions."""

    id: str
    exceptionCategory: str
    exceptionSeverity: str
    exceptionSummary: str
    status: str
    details: Optional[Dict[str, Any]] = None
    createdAt: datetime
    updatedAt: datetime
    invoice: Dict[str, Any]
    vendor: Optional[Dict[str, Any]] = None
    poDiscrepancy: Dict[str, Any]
    resolutions: List[Dict[str, Any]] = Field(default_factory=list)
