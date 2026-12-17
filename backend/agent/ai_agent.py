"""Main PayWise AI Accounts Payable Agent orchestrator."""

from __future__ import annotations

from collections import OrderedDict
import logging
import time
from typing import Any, Callable, Optional

from agent.config import AgentSettings, get_settings, redact_secrets
from agent.feedback_manager import FeedbackManager
from agent.groq_client import GroqClientError, GroqInvoiceAnalyzer
from agent.hindsight_memory import HindsightMemoryManager, build_vendor_key
from agent.risk_analyzer import run_deterministic_checks, synthesize_risk_assessment
from agent.schemas import (
    ComponentHealth,
    GroqAnalysisOutput,
    HealthStatusResponse,
    HumanFeedbackRequest,
    HumanFeedbackResponse,
    InvoiceAnalysisRequest,
    InvoiceAnalysisResponse,
    MemoryItem,
)
from agent.vendor_analyzer import evaluate_vendor_context


logger = logging.getLogger("paywise.agent")


class PayWiseAIAgent:
    """Orchestrates Hindsight memory retrieval, deterministic checks, Groq analysis, and feedback."""

    def __init__(
        self,
        *,
        settings: Optional[AgentSettings] = None,
        groq_analyzer: Optional[GroqInvoiceAnalyzer] = None,
        memory_manager: Optional[HindsightMemoryManager] = None,
        feedback_manager: Optional[FeedbackManager] = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.memory = memory_manager or HindsightMemoryManager(settings=self.settings)
        self.groq = groq_analyzer or GroqInvoiceAnalyzer(settings=self.settings)
        self.feedback = feedback_manager or FeedbackManager(memory_manager=self.memory)
        self._idempotency_cache: OrderedDict[str, InvoiceAnalysisResponse] = OrderedDict()
        self._max_cache_size = 256

    def _get_cached_response(self, request_id: Optional[str]) -> Optional[InvoiceAnalysisResponse]:
        if not request_id:
            return None
        return self._idempotency_cache.get(request_id)

    def _cache_response(self, request_id: Optional[str], response: InvoiceAnalysisResponse) -> None:
        if not request_id:
            return
        self._idempotency_cache[request_id] = response
        self._idempotency_cache.move_to_end(request_id)
        while len(self._idempotency_cache) > self._max_cache_size:
            self._idempotency_cache.popitem(last=False)

    def analyze_invoice(
        self,
        payload: InvoiceAnalysisRequest | dict[str, Any],
    ) -> InvoiceAnalysisResponse:
        """Execute the full buyer-side AP analysis workflow for an incoming invoice."""
        request = (
            payload
            if isinstance(payload, InvoiceAnalysisRequest)
            else InvoiceAnalysisRequest.model_validate(payload)
        )

        cached = self._get_cached_response(request.request_id)
        if cached is not None:
            return cached

        invoice = request.invoice
        vendor_key = build_vendor_key(invoice.vendor_name, invoice.vendor_id)

        # 1 & 2. Retrieve isolated vendor history, discrepancies, feedback, and company policies
        vendor_history = self.memory.retrieve_vendor_context(
            vendor_name=invoice.vendor_name,
            vendor_id=invoice.vendor_id,
            tenant_id=request.tenant_id,
            invoice_number=invoice.invoice_number,
            total_amount=invoice.total_amount,
        )

        # 3. Evaluate vendor patterns and bank reference consistency
        vendor_eval = evaluate_vendor_context(
            invoice=invoice,
            vendor_history=vendor_history,
            bank_check=request.bank_detail_check,
        )

        # 4. Run deterministic risk checks
        deterministic = run_deterministic_checks(
            invoice=invoice,
            po_verification=request.po_verification,
            duplicate_check=request.duplicate_check,
            bank_check=request.bank_detail_check,
            vendor_history=vendor_history,
            vendor_eval=vendor_eval,
            settings=self.settings,
        )

        det_findings_for_llm = [
            {
                "factor": f.factor,
                "severity": f.severity,
                "evidence": f.evidence,
                "source": f.source,
                "category": f.category,
            }
            for f in deterministic["factors"]
        ]

        # 5. Analyze context using Groq LLM with strict Pydantic validation
        groq_output: Optional[GroqAnalysisOutput] = None
        groq_error: Optional[str] = None
        try:
            groq_output = self.groq.analyze(
                invoice=invoice,
                po_verification=request.po_verification,
                duplicate_check=request.duplicate_check,
                bank_check=request.bank_detail_check,
                vendor_history=vendor_history,
                company_policies=request.company_policies,
                deterministic_findings=det_findings_for_llm,
            )
        except GroqClientError as exc:
            groq_error = str(exc)
            logger.warning("Groq analysis degraded for vendor '%s': %s", vendor_key, redact_secrets(groq_error))
        except Exception as exc:
            groq_error = f"Unexpected Groq error: {redact_secrets(str(exc))}"
            logger.exception("Unexpected error during Groq call for vendor '%s'", vendor_key)

        # 6. Combine deterministic checks + Groq analysis into explainable structured response
        response = synthesize_risk_assessment(
            invoice=invoice,
            po_verification=request.po_verification,
            vendor_history=vendor_history,
            vendor_eval=vendor_eval,
            deterministic=deterministic,
            groq_output=groq_output,
            groq_error=groq_error,
            settings=self.settings,
        )

        # 7. Store unverified AI prediction trace (explicitly isolated from verified human facts)
        if vendor_history.memory_retrieved and request.invoice_id:
            try:
                self.memory.retain_experience_memory(
                    vendor_name=invoice.vendor_name or vendor_key,
                    invoice_id=request.invoice_id,
                    content=(
                        f"[UNVERIFIED AI PREDICTION] invoice_id={request.invoice_id}, "
                        f"invoice_number={invoice.invoice_number or 'N/A'}, "
                        f"recommendation={response.recommendation}, risk_score={response.risk_score}, "
                        f"degraded_mode={response.degraded_mode}. summary={response.explanation}"
                    ),
                    vendor_id=invoice.vendor_id,
                    tenant_id=request.tenant_id,
                    record_kind="ai_prediction",
                    tags=["ai_prediction", "unverified"],
                    metadata={"risk_score": str(response.risk_score), "recommendation": response.recommendation},
                )
            except Exception as exc:
                logger.debug("Non-fatal: unable to record AI prediction trace: %s", redact_secrets(str(exc)))

        self._cache_response(request.request_id, response)
        return response

    def check_health(
        self,
        db_health_fn: Optional[Callable[[], ComponentHealth]] = None,
    ) -> HealthStatusResponse:
        """Report separate health status for Application, Groq, Hindsight, and Database."""
        app_health = ComponentHealth(
            status="healthy",
            configured=True,
            detail="PayWise AI agent module loaded and operational.",
        )
        groq_health = self.groq.check_health()
        hindsight_health = self.memory.check_health()

        if db_health_fn is not None:
            start = time.perf_counter()
            try:
                db_health = db_health_fn()
            except Exception as exc:
                db_health = ComponentHealth(
                    status="unhealthy",
                    configured=bool(self.settings.database_url),
                    detail=f"Database health check error: {redact_secrets(str(exc))}",
                    latency_ms=round((time.perf_counter() - start) * 1000, 2),
                )
        elif self.settings.database_url:
            db_health = ComponentHealth(
                status="degraded",
                configured=True,
                detail="DATABASE_URL is set, but main backend DB probe is not attached yet.",
            )
        else:
            db_health = ComponentHealth(
                status="not_configured",
                configured=False,
                detail="DATABASE_URL is not configured (managed by main FastAPI backend).",
            )

        return HealthStatusResponse(
            application=app_health,
            groq=groq_health,
            hindsight=hindsight_health,
            database=db_health,
        )


_default_agent: Optional[PayWiseAIAgent] = None


def get_agent() -> PayWiseAIAgent:
    """Return shared PayWiseAIAgent instance for FastAPI backend integration."""
    global _default_agent
    if _default_agent is None:
        _default_agent = PayWiseAIAgent()
    return _default_agent


def reset_agent() -> None:
    """Reset the shared singleton agent (useful in tests)."""
    global _default_agent
    _default_agent = None


def analyze_invoice(payload: InvoiceAnalysisRequest | dict[str, Any]) -> InvoiceAnalysisResponse:
    """Public integration entrypoint for Member 3's FastAPI backend."""
    return get_agent().analyze_invoice(payload)


def recall_vendor_memory(
    vendor_name: str,
    query: str = "historical transactions, verified discrepancies, payment behavior",
    *,
    vendor_id: Optional[str] = None,
    tenant_id: str = "default",
) -> list[MemoryItem]:
    """Retrieve isolated vendor memories from Hindsight."""
    return get_agent().memory.recall_vendor_memory(
        vendor_name=vendor_name,
        query=query,
        vendor_id=vendor_id,
        tenant_id=tenant_id,
    )


def retain_vendor_memory(
    vendor_name: str,
    content: str,
    *,
    vendor_id: Optional[str] = None,
    tenant_id: str = "default",
    document_id: Optional[str] = None,
    tags: Optional[list[str]] = None,
    metadata: Optional[dict[str, str]] = None,
    timestamp: Optional[str] = None,
    source_dataset: str = "application",
) -> dict[str, Any]:
    """Store verified vendor memory in Hindsight."""
    return get_agent().memory.retain_vendor_memory(
        vendor_name=vendor_name,
        content=content,
        vendor_id=vendor_id,
        tenant_id=tenant_id,
        document_id=document_id,
        tags=tags,
        metadata=metadata,
        timestamp=timestamp,
        source_dataset=source_dataset,
    )


def retain_feedback(feedback: HumanFeedbackRequest | dict[str, Any]) -> HumanFeedbackResponse:
    """Store verified human decision and reasoning in Hindsight."""
    return get_agent().feedback.retain_feedback(feedback)


def recall_feedback(
    vendor_name: str,
    *,
    vendor_id: Optional[str] = None,
    tenant_id: str = "default",
    query: str = "verified human decisions, reasons, rejections, approvals, corrections",
) -> list[MemoryItem]:
    """Retrieve verified human feedback for a vendor."""
    return get_agent().feedback.recall_feedback(
        vendor_name=vendor_name,
        vendor_id=vendor_id,
        tenant_id=tenant_id,
        query=query,
    )


def check_system_health(
    db_health_fn: Optional[Callable[[], ComponentHealth]] = None,
) -> HealthStatusResponse:
    """Return separated health status for Application, Groq, Hindsight, and Database."""
    return get_agent().check_health(db_health_fn=db_health_fn)
