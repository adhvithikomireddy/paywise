"""Official Groq API client wrapper with structured output validation and retries."""

from __future__ import annotations

import logging
import re
import time
from typing import Any, Optional

from groq import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    Groq,
    RateLimitError,
)
from pydantic import ValidationError

from agent.config import AgentSettings, get_settings, redact_secrets
from agent.prompts import SYSTEM_PROMPT, build_analysis_user_prompt
from agent.schemas import (
    BankDetailCheckResult,
    ComponentHealth,
    DuplicateCheckResult,
    GroqAnalysisOutput,
    InvoiceData,
    POVerificationResult,
    VendorHistoryContext,
)


logger = logging.getLogger("paywise.groq")


class GroqClientError(Exception):
    """Base error raised by the PayWise Groq integration."""


class GroqConfigurationError(GroqClientError):
    """Raised when GROQ_API_KEY or model configuration is missing."""


class GroqTimeoutError(GroqClientError):
    """Raised when Groq requests exceed the configured timeout."""


class GroqServiceError(GroqClientError):
    """Raised when Groq API fails due to connection, auth, or rate-limit errors."""


class GroqResponseValidationError(GroqClientError):
    """Raised when Groq returns malformed JSON or output failing Pydantic validation."""


def _strip_json_fences(raw_text: str) -> str:
    text = raw_text.strip()
    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, flags=re.DOTALL | re.IGNORECASE)
    if fence_match:
        return fence_match.group(1).strip()
    return text


def _supports_strict_json_schema(model_name: str) -> bool:
    lowered = model_name.lower()
    return lowered.startswith("openai/gpt-oss-") or lowered.startswith("moonshotai/kimi-")


class GroqInvoiceAnalyzer:
    """Client for structured Accounts Payable analysis via Groq."""

    def __init__(
        self,
        settings: Optional[AgentSettings] = None,
        client: Optional[Any] = None,
    ) -> None:
        self.settings = settings or get_settings()
        self._client = client

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        if not self.settings.groq_api_key:
            raise GroqConfigurationError(
                "GROQ_API_KEY is not configured. Set GROQ_API_KEY in your environment or .env file."
            )
        self._client = Groq(
            api_key=self.settings.groq_api_key,
            timeout=self.settings.groq_timeout_seconds,
            max_retries=0,  # Managed explicitly below for predictable exponential backoff.
        )
        return self._client

    def _build_response_format(self) -> dict[str, Any]:
        if _supports_strict_json_schema(self.settings.groq_model):
            schema = GroqAnalysisOutput.model_json_schema()
            return {
                "type": "json_schema",
                "json_schema": {
                    "name": "GroqAnalysisOutput",
                    "strict": True,
                    "schema": schema,
                },
            }
        return {"type": "json_object"}

    def analyze(
        self,
        invoice: InvoiceData,
        po_verification: POVerificationResult,
        duplicate_check: DuplicateCheckResult,
        bank_check: Optional[BankDetailCheckResult],
        vendor_history: VendorHistoryContext,
        company_policies: list[str],
        deterministic_findings: list[dict[str, Any]],
    ) -> GroqAnalysisOutput:
        """Send structured context to Groq and validate the returned JSON via Pydantic."""
        client = self._get_client()
        user_prompt = build_analysis_user_prompt(
            invoice=invoice,
            po_verification=po_verification,
            duplicate_check=duplicate_check,
            bank_check=bank_check,
            vendor_history=vendor_history,
            company_policies=company_policies,
            deterministic_findings=deterministic_findings,
        )

        max_attempts = max(1, self.settings.groq_max_retries)
        last_error: Optional[Exception] = None

        for attempt in range(1, max_attempts + 1):
            try:
                completion = client.chat.completions.create(
                    model=self.settings.groq_model,
                    messages=[
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": user_prompt},
                    ],
                    temperature=0.1,
                    response_format=self._build_response_format(),
                )
                content = completion.choices[0].message.content
                if not content or not isinstance(content, str):
                    raise GroqResponseValidationError("Groq returned an empty response body.")
                cleaned = _strip_json_fences(content)
                return GroqAnalysisOutput.model_validate_json(cleaned)

            except (ValidationError, ValueError) as exc:
                logger.warning(
                    "Groq response failed schema validation (attempt %d/%d): %s",
                    attempt,
                    max_attempts,
                    redact_secrets(str(exc)),
                )
                raise GroqResponseValidationError(
                    f"Groq returned invalid structured output: {exc}"
                ) from exc

            except APITimeoutError as exc:
                last_error = exc
                logger.warning("Groq API timeout (attempt %d/%d)", attempt, max_attempts)
                if attempt == max_attempts:
                    raise GroqTimeoutError(
                        f"Groq request timed out after {max_attempts} attempt(s)."
                    ) from exc

            except RateLimitError as exc:
                last_error = exc
                logger.warning("Groq API rate limit hit (attempt %d/%d)", attempt, max_attempts)
                if attempt == max_attempts:
                    raise GroqServiceError(
                        "Groq rate limit exceeded across retry attempts."
                    ) from exc

            except APIConnectionError as exc:
                last_error = exc
                logger.warning("Groq API connection error (attempt %d/%d)", attempt, max_attempts)
                if attempt == max_attempts:
                    raise GroqServiceError(
                        "Unable to reach Groq API service."
                    ) from exc

            except APIStatusError as exc:
                status_code = getattr(exc, "status_code", None)
                if status_code is not None and status_code < 500 and status_code != 429:
                    raise GroqServiceError(
                        f"Groq API rejected request (status {status_code})."
                    ) from exc
                last_error = exc
                logger.warning(
                    "Groq transient status error %s (attempt %d/%d)",
                    status_code,
                    attempt,
                    max_attempts,
                )
                if attempt == max_attempts:
                    raise GroqServiceError(
                        f"Groq API error (status {status_code}) after {max_attempts} attempts."
                    ) from exc

            except GroqClientError:
                raise

            except Exception as exc:
                raise GroqServiceError(f"Unexpected Groq error: {redact_secrets(str(exc))}") from exc

            backoff_seconds = min(2 ** (attempt - 1), 8)
            time.sleep(backoff_seconds)

        raise GroqServiceError(f"Groq analysis failed: {last_error}")

    def check_health(self) -> ComponentHealth:
        """Check Groq configuration and API reachability without leaking secrets."""
        if not self.settings.groq_api_key:
            return ComponentHealth(
                status="not_configured",
                configured=False,
                detail="GROQ_API_KEY is not set.",
            )

        start = time.perf_counter()
        try:
            client = self._get_client()
            client.models.list()
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            return ComponentHealth(
                status="healthy",
                configured=True,
                detail=f"Connected to Groq API (model={self.settings.groq_model}).",
                latency_ms=latency_ms,
            )
        except Exception as exc:
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            return ComponentHealth(
                status="unhealthy",
                configured=True,
                detail=f"Groq health check failed: {redact_secrets(str(exc))}",
                latency_ms=latency_ms,
            )
