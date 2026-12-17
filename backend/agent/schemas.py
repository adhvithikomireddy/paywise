"""Pydantic data models for the PayWise AI Accounts Payable Agent."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal, Optional
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field


RecommendationType = Literal["APPROVE", "HOLD", "NEEDS_REVIEW"]
HumanDecisionType = Literal["APPROVE", "REJECT", "HOLD", "NEEDS_REVIEW"]
RiskLevelType = Literal["LOW", "MEDIUM", "HIGH"]
SeverityType = Literal["LOW", "MEDIUM", "HIGH"]
FactorCategoryType = Literal[
    "confirmed_discrepancy",
    "potential_anomaly",
    "missing_information",
    "ai_observation",
]
FactorSourceType = Literal[
    "verified_backend_data",
    "hindsight_memory",
    "deterministic_rule",
    "ai_analysis",
]


def utc_now_iso() -> str:
    """Return an ISO-8601 UTC timestamp string."""
    return datetime.now(timezone.utc).isoformat()


class InvoiceLineItem(BaseModel):
    """Single line item extracted from an invoice."""

    model_config = ConfigDict(extra="ignore")

    line_number: Optional[int] = None
    description: Optional[str] = None
    quantity: Optional[float] = None
    unit_price: Optional[float] = None
    amount: Optional[float] = None
    sku: Optional[str] = None


class InvoiceData(BaseModel):
    """Structured invoice payload aligned with shared/sample_invoice.json."""

    model_config = ConfigDict(extra="ignore")

    vendor_name: Optional[str] = None
    vendor_id: Optional[str] = None
    invoice_number: Optional[str] = None
    invoice_date: Optional[str] = None
    due_date: Optional[str] = None
    subtotal: Optional[float] = None
    tax: Optional[float] = None
    total_amount: Optional[float] = None
    currency: Optional[str] = None
    purchase_order_number: Optional[str] = None
    bank_account: Optional[str] = None
    routing_number: Optional[str] = None
    iban: Optional[str] = None
    payment_terms: Optional[str] = None
    line_items: list[InvoiceLineItem] = Field(default_factory=list)
    source_dataset: Literal["application", "bpi_2019", "docile", "synthetic_test"] = "application"
    raw_metadata: dict[str, Any] = Field(default_factory=dict)


class POVerificationResult(BaseModel):
    """Purchase order verification results provided by the main backend."""

    model_config = ConfigDict(extra="ignore")

    po_found: bool = False
    po_number: Optional[str] = None
    po_amount: Optional[float] = None
    po_currency: Optional[str] = None
    po_vendor_name: Optional[str] = None
    goods_received: Optional[bool] = None
    matching_type: Optional[str] = None
    status: Literal["MATCHED", "MISMATCH", "NOT_FOUND", "PARTIAL", "UNVERIFIED"] = "UNVERIFIED"
    discrepancies: list[str] = Field(default_factory=list)


class DuplicateCheckResult(BaseModel):
    """Duplicate invoice check results provided by the main backend."""

    model_config = ConfigDict(extra="ignore")

    is_duplicate: bool = False
    duplicate_confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    matching_invoice_ids: list[str] = Field(default_factory=list)
    match_reason: Optional[str] = None


class BankDetailCheckResult(BaseModel):
    """Comparison of invoice bank details against verified vendor records."""

    model_config = ConfigDict(extra="ignore")

    bank_details_changed: bool = False
    previous_bank_reference: Optional[str] = None
    current_bank_reference: Optional[str] = None
    verified_change: Optional[bool] = None


class InvoiceAnalysisRequest(BaseModel):
    """Full input payload accepted by analyze_invoice()."""

    model_config = ConfigDict(extra="ignore")

    invoice_id: Optional[str] = None
    tenant_id: str = "default"
    request_id: Optional[str] = None
    invoice: InvoiceData
    po_verification: POVerificationResult = Field(default_factory=POVerificationResult)
    duplicate_check: DuplicateCheckResult = Field(default_factory=DuplicateCheckResult)
    bank_detail_check: Optional[BankDetailCheckResult] = None
    company_policies: list[str] = Field(default_factory=list)


class MemoryItem(BaseModel):
    """Single normalized memory entry retrieved from Hindsight."""

    model_config = ConfigDict(extra="ignore")

    text: str
    memory_type: str = "unknown"
    source_bank: str = "vendor"
    tags: list[str] = Field(default_factory=list)
    timestamp: Optional[str] = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class VendorHistoryContext(BaseModel):
    """Aggregated vendor and policy context retrieved before analysis."""

    model_config = ConfigDict(extra="ignore")

    vendor_key: str
    tenant_id: str = "default"
    memory_retrieved: bool = False
    memory_error: Optional[str] = None
    transactions: list[MemoryItem] = Field(default_factory=list)
    verified_discrepancies: list[MemoryItem] = Field(default_factory=list)
    human_feedback: list[MemoryItem] = Field(default_factory=list)
    company_policies: list[MemoryItem] = Field(default_factory=list)
    reflection_summary: Optional[str] = None
    typical_amount_min: Optional[float] = None
    typical_amount_max: Optional[float] = None
    typical_amount_avg: Optional[float] = None
    known_bank_reference: Optional[str] = None


class LLMObservationItem(BaseModel):
    """Structured finding produced by Groq LLM analysis."""

    model_config = ConfigDict(extra="ignore")

    factor: str
    severity: SeverityType
    evidence: str


class GroqAnalysisOutput(BaseModel):
    """Validated structured output expected from the Groq LLM."""

    model_config = ConfigDict(extra="ignore")

    summary_explanation: str
    suggested_recommendation: RecommendationType
    llm_risk_adjustment: int = Field(default=0, ge=-15, le=25)
    confirmed_discrepancies: list[LLMObservationItem] = Field(default_factory=list)
    potential_anomalies: list[LLMObservationItem] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    ai_observations: list[str] = Field(default_factory=list)
    vendor_history_assessment: str = ""
    policy_considerations: list[str] = Field(default_factory=list)


class RiskFactor(BaseModel):
    """Individual risk factor in the final API response."""

    model_config = ConfigDict(extra="ignore")

    factor: str
    severity: SeverityType
    evidence: str
    source: FactorSourceType
    category: FactorCategoryType = "confirmed_discrepancy"


class EvidenceItem(BaseModel):
    """Verifiable supporting evidence item attached to the analysis."""

    model_config = ConfigDict(extra="ignore")

    claim: str
    evidence: str
    source: FactorSourceType


class ScoreComponent(BaseModel):
    """Transparent scoring breakdown item for explainability."""

    rule: str
    points: int
    reason: str


class InvoiceAnalysisResponse(BaseModel):
    """Final structured AI response matching shared API contract."""

    model_config = ConfigDict(extra="ignore")

    recommendation: RecommendationType
    risk_score: int = Field(ge=0, le=100)
    risk_level: RiskLevelType
    explanation: str
    risk_factors: list[RiskFactor] = Field(default_factory=list)
    supporting_evidence: list[EvidenceItem] = Field(default_factory=list)
    vendor_history_summary: str
    memory_retrieved: bool
    requires_human_review: bool

    # Operational & explainability metadata
    analysis_id: str = Field(default_factory=lambda: str(uuid4()))
    vendor_key: Optional[str] = None
    degraded_mode: bool = False
    service_warnings: list[str] = Field(default_factory=list)
    deterministic_score: int = Field(default=0, ge=0, le=100)
    score_breakdown: list[ScoreComponent] = Field(default_factory=list)
    ai_observations: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    analyzed_at: str = Field(default_factory=utc_now_iso)


class HumanFeedbackRequest(BaseModel):
    """Human decision and reasoning submitted after reviewing an invoice."""

    model_config = ConfigDict(extra="ignore")

    invoice_id: str
    invoice_number: Optional[str] = None
    vendor_id: Optional[str] = None
    vendor_name: str
    tenant_id: str = "default"
    human_decision: HumanDecisionType
    decision_reason: str
    reviewer_id: Optional[str] = None
    ai_recommendation: Optional[RecommendationType] = None
    ai_risk_score: Optional[int] = Field(default=None, ge=0, le=100)
    verified_discrepancies: list[str] = Field(default_factory=list)
    correction_to_previous: bool = False
    investigation_outcome: Optional[str] = None
    invoice_amount: Optional[float] = None
    currency: Optional[str] = None
    purchase_order_number: Optional[str] = None
    bank_reference: Optional[str] = None


class HumanFeedbackResponse(BaseModel):
    """Result of storing verified human feedback in Hindsight."""

    status: Literal["stored", "failed"]
    invoice_id: str
    vendor_key: str
    document_ids: list[str] = Field(default_factory=list)
    message: str


class ComponentHealth(BaseModel):
    """Health status for a single subsystem."""

    status: Literal["healthy", "degraded", "unhealthy", "not_configured"]
    configured: bool
    detail: str
    latency_ms: Optional[float] = None


class HealthStatusResponse(BaseModel):
    """Separated health status across Application, Groq, Hindsight, and Database."""

    application: ComponentHealth
    groq: ComponentHealth
    hindsight: ComponentHealth
    database: ComponentHealth
    checked_at: str = Field(default_factory=utc_now_iso)
