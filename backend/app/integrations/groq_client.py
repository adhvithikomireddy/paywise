"""Groq API client adapter with timeout, retry, and structured JSON enforcement."""

import json
from dataclasses import dataclass
from typing import Any, Dict

import httpx
from groq import APIConnectionError, APIStatusError, APITimeoutError, Groq

from app.config import Settings
from app.utils.exceptions import ExternalServiceError
from app.utils.logger import get_logger

logger = get_logger(__name__)


@dataclass
class GroqCompletionResult:
    """Raw completion response metadata from Groq."""

    content: str
    provider: str
    model: str


class GroqClientAdapter:
    """Modular wrapper around the official Groq Python SDK."""

    provider_name = "groq"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @property
    def is_configured(self) -> bool:
        return bool(self.settings.groq_api_key and self.settings.groq_api_key.strip())

    def generate_json(self, *, system_prompt: str, user_prompt: str) -> GroqCompletionResult:
        """Invoke Groq chat completions expecting a JSON object response."""
        if not self.is_configured:
            raise ExternalServiceError(
                "Groq API key is not configured.",
                details={"provider": "groq"},
            )

        client = Groq(
            api_key=self.settings.groq_api_key.strip(),
            timeout=httpx.Timeout(self.settings.groq_timeout_seconds),
            max_retries=self.settings.groq_max_retries,
        )

        try:
            response = client.chat.completions.create(
                model=self.settings.groq_model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.1,
                response_format={"type": "json_object"},
            )
        except APITimeoutError as exc:
            logger.warning("Groq request timed out")
            raise ExternalServiceError("Groq AI request timed out.", details={"reason": "timeout"}) from exc
        except APIConnectionError as exc:
            logger.warning("Groq connection error")
            raise ExternalServiceError("Unable to reach Groq AI service.", details={"reason": "connection_error"}) from exc
        except APIStatusError as exc:
            logger.warning("Groq API returned HTTP %s", exc.status_code)
            raise ExternalServiceError(
                f"Groq AI service returned status {exc.status_code}.",
                details={"status_code": exc.status_code},
            ) from exc
        except Exception as exc:
            logger.warning("Unexpected Groq client error: %s", type(exc).__name__)
            raise ExternalServiceError(f"Groq AI error: {type(exc).__name__}") from exc

        content = ""
        if response.choices and response.choices[0].message:
            content = response.choices[0].message.content or ""

        if not content.strip():
            raise ExternalServiceError("Groq AI returned an empty response.")

        # Validate basic JSON parsability here before schema validation downstream
        try:
            json.loads(content)
        except json.JSONDecodeError as exc:
            raise ExternalServiceError("Groq AI returned malformed JSON.") from exc

        return GroqCompletionResult(
            content=content,
            provider=self.provider_name,
            model=getattr(response, "model", None) or self.settings.groq_model,
        )
