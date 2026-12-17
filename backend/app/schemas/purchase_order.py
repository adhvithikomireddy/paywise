"""Pydantic schemas for Purchase Orders."""

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class PurchaseOrderSchema(BaseModel):
    """Purchase order schema."""

    id: str
    poNumber: str
    vendorId: str
    totalAmount: float
    currency: str
    status: str
    expectedLineItems: Optional[List[Dict[str, Any]]] = Field(default=None)
    createdAt: datetime
