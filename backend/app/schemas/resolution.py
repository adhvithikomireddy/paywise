"""Pydantic schemas for human reviewer resolutions."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import AliasChoices, BaseModel, Field

AllowedDecision = Literal["approved", "rejected", "needs_more_information"]

# Matches the values sent by frontend/src/components/review/ReviewerDecisionModal.jsx.
AllowedVerificationStatus = Literal[
    "Verified by Finance",
    "Verified with Procurement / Ops",
    "Pending Vendor Confirmation",
    "Escalated to Controller / Treasury",
]

# Only values confirming direct human verification may be retained as verified memories.
VERIFIED_STATUSES = frozenset({
    "Verified by Finance",
    "Verified with Procurement / Ops",
})


class ResolutionRequest(BaseModel):
    """Payload accepted by POST /api/exceptions/{id}/resolve."""

    decision: AllowedDecision
    resolution_notes: str = Field(
        ...,
        min_length=1,
        max_length=2000,
        validation_alias=AliasChoices("resolution_notes", "resolutionNotes"),
    )
    actual_cause: str = Field(
        ...,
        min_length=1,
        max_length=500,
        validation_alias=AliasChoices("actual_cause", "actualCause"),
    )
    verification_status: AllowedVerificationStatus = Field(
        ...,
        validation_alias=AliasChoices("verification_status", "verificationStatus"),
    )
    # TODO: Derive reviewer_name from the authenticated user identity once user auth replaces API-key auth.
    reviewer_name: str = Field(
        default="Finance Reviewer",
        max_length=100,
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
