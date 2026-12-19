"""Decimal helpers for exact monetary arithmetic and JSON serialization."""

from decimal import ROUND_HALF_UP, Decimal
from typing import Optional, Union

TWO_PLACES = Decimal("0.01")
MoneyInput = Union[Decimal, float, int, str, None]


def to_decimal(value: MoneyInput, default: Decimal = Decimal("0.00")) -> Decimal:
    """Convert a numeric value to a Decimal rounded to 2 decimal places (ROUND_HALF_UP)."""
    if value is None:
        return default
    if isinstance(value, Decimal):
        return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
    return Decimal(str(value)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def to_float(value: MoneyInput) -> Optional[float]:
    """Convert a Decimal or numeric value to a float for JSON responses, preserving None."""
    if value is None:
        return None
    return float(value)
