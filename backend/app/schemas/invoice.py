"""Pydantic schemas for invoices and line items."""

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class LineItemResponse(BaseModel):
    """Frontend-compatible camelCase invoice line item schema."""

    id: str
    description: str
    invoiceQty: float
    invoiceUnitPrice: float
    invoiceTotal: float
    poQty: Optional[float] = None
    poUnitPrice: Optional[float] = None
    poTotal: Optional[float] = None
    variance: float = 0.0
    matchStatus: str = "PENDING"


class InvoiceSummaryException(BaseModel):
    """Exception summary embedded on invoice details."""

    id: str
    exceptionCategory: str
    exceptionSeverity: str
    exceptionSummary: str
    status: str
    createdAt: datetime


class InvoiceResponse(BaseModel):
    """Frontend-compatible camelCase invoice response schema."""

    id: str
    exceptionId: Optional[str] = None
    invoiceNumber: str
    vendorId: Optional[str] = None
    vendorName: str
    vendorCode: Optional[str] = None
    department: Optional[str] = None
    costCenter: Optional[str] = None
    invoiceDate: Optional[str] = None
    dueDate: Optional[str] = None
    amount: float
    subtotal: float
    tax: float
    currency: str
    poNumber: Optional[str] = None
    poAmount: Optional[float] = None
    status: str
    riskLevel: str
    riskScore: int
    paymentTerms: Optional[str] = None
    bankLast4: Optional[str] = None
    expectedBankLast4: Optional[str] = None
    submittedBy: Optional[str] = None
    extractedAt: datetime
    exceptionCategory: Optional[str] = None
    exceptionSeverity: Optional[str] = None
    exceptionSummary: Optional[str] = None
    lineItems: List[LineItemResponse] = Field(default_factory=list)

    # Extended audit & analysis fields for upload & detail views
    extractionConfidence: float = 1.0
    extractionWarnings: List[str] = Field(default_factory=list)
    poComparison: Optional[Dict[str, Any]] = None
    exceptions: List[InvoiceSummaryException] = Field(default_factory=list)
    latestAiAnalysis: Optional[Dict[str, Any]] = None


class InvoiceListResponse(BaseModel):
    """Collection wrapper for listing invoices."""

    items: List[InvoiceResponse]
    total: int
