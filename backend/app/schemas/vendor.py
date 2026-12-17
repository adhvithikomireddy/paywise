"""Pydantic schemas for vendor master and vendor history endpoints."""

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class VendorDetail(BaseModel):
    """Vendor master details."""

    id: str
    vendorName: str
    vendorCode: str
    paymentTerms: str
    bankAccountLast4: Optional[str] = None
    address: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime


class VendorHistoryResponse(BaseModel):
    """Response schema for GET /api/vendors/{id}/history."""

    vendor: VendorDetail
    previousInvoices: List[Dict[str, Any]] = Field(default_factory=list)
    previousExceptions: List[Dict[str, Any]] = Field(default_factory=list)
    historicalResolutions: List[Dict[str, Any]] = Field(default_factory=list)
    recurringDiscrepancies: List[Dict[str, Any]] = Field(default_factory=list)
    riskInfo: Dict[str, Any] = Field(default_factory=dict)
    memoryInfo: Dict[str, Any] = Field(default_factory=dict)
