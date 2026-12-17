"""Centralized logging configuration with secret redaction."""

import logging
import re
from typing import Iterable


class SecretRedactionFilter(logging.Filter):
    """Mask sensitive tokens and API keys from log messages."""

    _PATTERNS: Iterable[re.Pattern[str]] = (
        re.compile(r"(gsk_[A-Za-z0-9_-]{8,})"),
        re.compile(r"(Bearer\s+[A-Za-z0-9._-]+)", re.IGNORECASE),
        re.compile(r"(api[_-]?key\s*[=:]\s*)([^\s,;\"']+)", re.IGNORECASE),
    )

    def filter(self, record: logging.LogRecord) -> bool:
        message = str(record.getMessage())
        for idx, pattern in enumerate(self._PATTERNS):
            if idx == 2:
                message = pattern.sub(r"\1***REDACTED***", message)
            else:
                message = pattern.sub("***REDACTED***", message)
        record.msg = message
        record.args = ()
        return True


def setup_logging(level: str = "INFO") -> None:
    """Configure application-wide logging format and redaction filter."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    formatter = logging.Formatter(
        "%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    root_logger = logging.getLogger()
    root_logger.setLevel(numeric_level)

    if not root_logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(formatter)
        handler.addFilter(SecretRedactionFilter())
        root_logger.addHandler(handler)
    else:
        for handler in root_logger.handlers:
            handler.setFormatter(formatter)
            if not any(isinstance(f, SecretRedactionFilter) for f in handler.filters):
                handler.addFilter(SecretRedactionFilter())


def get_logger(name: str) -> logging.Logger:
    """Return a module logger."""
    return logging.getLogger(name)
