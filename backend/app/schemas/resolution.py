"""Pydantic schemas for human reviewer resolutions."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import AliasChoices, BaseModel, Field

AllowedDecision = Literal["approved", "rejected", "needs_more_information"]


class ResolutionRequest(BaseModel):
    """Payload accepted by POST /api/exceptions/{id}/resolve."""

    decision: AllowedDecision
    resolution_notes: str = Field(
        ...,
        min_length=1,
        validation_alias=AliasChoices("resolution_notes", "resolutionNotes"),
    )
    actual_cause: str = Field(
        ...,
        min_length=1,
        validation_alias=AliasChoices("actual_cause", "actualCause"),
    )
    verification_status: str = Field(
        ...,
        min_length=1,
        validation_alias=AliasChoices("verification_status", "verificationStatus"),
    )
    reviewer_name: str = Field(
        default="Finance Reviewer",
        validation_alias=AliasChoices("reviewer_name", "reviewerName"),
    )


class ResolutionResponse(BaseModel):
    """Confirmation returned after saving and retaining a reviewer resolution."""

    id: str
    exceptionId: str
    invoiceId: str
    decision: str
    exceptionStatus: str
    invoiceStatus: str
    resolutionNotes: str
    actualCause: str
    verificationStatus: str
    reviewerName: str
    hindsightRetained: bool
    hindsightStatus: str
    hindsightError: Optional[str] = None
    createdAt: datetime
