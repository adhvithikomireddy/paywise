"""Pydantic schemas for AI agent analysis and structured Groq validation."""

from datetime import datetime
from typing import List, Literal, Optional

from pydantic import AliasChoices, BaseModel, Field


class AnalyzeRequest(BaseModel):
    """Request payload for POST /api/agent/analyze."""

    invoice_id: str = Field(
        ...,
        min_length=1,
        validation_alias=AliasChoices("invoice_id", "invoiceId"),
    )


class RelevantMemoriesSchema(BaseModel):
    """Categorized historical memories retrieved from Hindsight."""

    previous_vendor_issues: List[str] = Field(default_factory=list)
    previous_invoice_corrections: List[str] = Field(default_factory=list)
    company_payment_policies: List[str] = Field(default_factory=list)
    historical_approval_decisions: List[str] = Field(default_factory=list)


class GroqStructuredOutput(BaseModel):
    """Strict schema validated against Groq LLM JSON output."""

    recommendation: Literal["APPROVE", "HOLD", "NEEDS_REVIEW"]
    risk_score: int = Field(ge=0, le=100)
    risk_level: Literal["LOW", "MEDIUM", "HIGH"]
    explanation: str = Field(min_length=1)
    reasons: List[str] = Field(default_factory=list)
    memory_used: List[str] = Field(default_factory=list)
    memory_influenced: bool = False
    influence_summary: str = ""


class AgentAnalyzeResponse(BaseModel):
    """Exact AI analysis response contract expected by the frontend."""

    id: Optional[str] = None
    invoice_id: str
    recommendation: Literal["APPROVE", "HOLD", "NEEDS_REVIEW"]
    risk_score: int = Field(ge=0, le=100)
    risk_level: Literal["LOW", "MEDIUM", "HIGH"]
    explanation: str
    reasons: List[str] = Field(default_factory=list)
    memory_used: List[str] = Field(default_factory=list)
    memory_influenced: bool = False
    influence_summary: str = ""
    relevant_memories: RelevantMemoriesSchema = Field(default_factory=RelevantMemoriesSchema)
    provider: str
    model: str
    is_fallback: bool = False
    created_at: Optional[datetime] = None
