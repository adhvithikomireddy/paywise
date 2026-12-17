"""PDF invoice text extraction, scanned-document detection, and structured parsing."""

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional

import pymupdf as fitz  # PyMuPDF

from app.services.ocr_service import OCRProvider
from app.utils.exceptions import ExtractionError
from app.utils.logger import get_logger

logger = get_logger(__name__)

_CURRENCY_MAP = {
    "$": "USD",
    "USD": "USD",
    "€": "EUR",
    "EUR": "EUR",
    "£": "GBP",
    "GBP": "GBP",
    "₹": "INR",
    "INR": "INR",
}

_NUMBER_RE = r"[\$€£₹]?\s*((?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]{1,2})?)"


@dataclass
class ExtractedLineItem:
    """Structured invoice line item parsed from PDF text."""

    description: str
    quantity: float
    unit_price: float
    total: float


@dataclass
class ExtractedInvoiceData:
    """Structured invoice extraction output with confidence and audit warnings."""

    invoice_number: Optional[str] = None
    vendor_name: Optional[str] = None
    vendor_address: Optional[str] = None
    invoice_date: Optional[str] = None
    due_date: Optional[str] = None
    subtotal: Optional[float] = None
    tax: Optional[float] = None
    total_amount: Optional[float] = None
    currency: str = "USD"
    po_number: Optional[str] = None
    payment_terms: Optional[str] = None
    bank_last4: Optional[str] = None
    department: Optional[str] = None
    cost_center: Optional[str] = None
    submitted_by: Optional[str] = None
    line_items: List[ExtractedLineItem] = field(default_factory=list)
    raw_text: str = ""
    is_scanned: bool = False
    ocr_used: bool = False
    ocr_provider: Optional[str] = None
    confidence: float = 0.0
    warnings: List[str] = field(default_factory=list)


def _parse_amount(value: Optional[str]) -> Optional[float]:
    if not value:
        return None
    cleaned = re.sub(r"[^\d.]", "", value.replace(",", ""))
    if not cleaned:
        return None
    try:
        return round(float(cleaned), 2)
    except ValueError:
        return None


def _extract_first(text: str, patterns: List[str], flags: int = re.IGNORECASE | re.MULTILINE) -> Optional[str]:
    for pat in patterns:
        match = re.search(pat, text, flags)
        if match:
            val = match.group(1).strip()
            if val:
                return val
    return None


def _detect_currency(text: str) -> str:
    explicit = _extract_first(text, [r"\bCurrency\s*[:\-]\s*(USD|EUR|GBP|INR)\b"])
    if explicit and explicit.upper() in _CURRENCY_MAP:
        return _CURRENCY_MAP[explicit.upper()]
    for symbol, code in (("EUR", "EUR"), ("€", "EUR"), ("GBP", "GBP"), ("£", "GBP"), ("INR", "INR"), ("₹", "INR")):
        if symbol in text:
            return code
    return "USD"


def _parse_line_items(lines: List[str]) -> List[ExtractedLineItem]:
    """Parse tabular line items across common invoice table formats."""
    items: List[ExtractedLineItem] = []

    # Format A: "Description | Qty | Unit Price | Total" or pipe-delimited
    pipe_pattern = re.compile(
        r"^\s*(?P<desc>[A-Za-z0-9][^|\n]{2,}?)\s*\|\s*(?P<qty>\d+(?:\.\d+)?)\s*\|\s*"
        r"[\$€£₹]?(?P<unit>[0-9,]+\.\d{2}|[0-9,]+)\s*\|\s*[\$€£₹]?(?P<total>[0-9,]+\.\d{2}|[0-9,]+)\s*$"
    )
    # Format B: "Description   10   $120.00   $1,200.00" (2+ spaces or tabs between columns)
    spaced_pattern = re.compile(
        r"^\s*(?P<desc>[A-Za-z][A-Za-z0-9\s,&()./\-]{2,}?)\s{2,}(?P<qty>\d+(?:\.\d+)?)\s+"
        r"[\$€£₹]?(?P<unit>[0-9,]+\.\d{2})\s+[\$€£₹]?(?P<total>[0-9,]+\.\d{2})\s*$"
    )
    # Format C: "1. Description - Qty: 10 @ $120.00 = $1,200.00"
    inline_pattern = re.compile(
        r"^\s*(?:\d+[\.\)]\s*)?(?P<desc>[A-Za-z][A-Za-z0-9\s,&()./\-]{2,}?)\s+-\s+"
        r"Qty\s*:\s*(?P<qty>\d+(?:\.\d+)?)\s*@\s*[\$€£₹]?(?P<unit>[0-9,]+(?:\.\d{1,2})?)\s*=\s*"
        r"[\$€£₹]?(?P<total>[0-9,]+(?:\.\d{1,2})?)\s*$",
        re.IGNORECASE,
    )
    # Format D: Single-space separated "Widget Assembly 5 100.00 500.00" (avoid matching summary rows)
    compact_pattern = re.compile(
        r"^\s*(?P<desc>(?!Subtotal|Tax|Total|Amount\s+Due|Balance|Invoice\s+Total)[A-Za-z][A-Za-z0-9\s,&()./\-]{2,}?)\s+"
        r"(?P<qty>\d+(?:\.\d+)?)\s+[\$€£₹](?P<unit>[0-9,]+\.\d{2})\s+[\$€£₹](?P<total>[0-9,]+\.\d{2})\s*$"
    )

    skip_prefixes = ("description", "item", "qty", "subtotal", "tax", "total", "balance", "amount due")
    for raw_line in lines:
        line = raw_line.strip()
        if not line or line.lower().startswith(skip_prefixes):
            continue
        for pat in (pipe_pattern, spaced_pattern, inline_pattern, compact_pattern):
            m = pat.match(line)
            if m:
                qty = float(m.group("qty"))
                unit = _parse_amount(m.group("unit")) or 0.0
                total = _parse_amount(m.group("total")) or round(qty * unit, 2)
                items.append(
                    ExtractedLineItem(
                        description=m.group("desc").strip(),
                        quantity=qty,
                        unit_price=unit,
                        total=total,
                    )
                )
                break
    return items


class PDFInvoiceExtractor:
    """Extracts structured invoice information from digital and scanned PDFs."""

    def __init__(self, ocr_provider: OCRProvider) -> None:
        self.ocr_provider = ocr_provider

    def extract_from_path(self, pdf_path: Path) -> ExtractedInvoiceData:
        """Read a PDF from disk, apply OCR if scanned, and parse structured invoice fields."""
        try:
            doc = fitz.open(str(pdf_path))
        except Exception as exc:
            raise ExtractionError(f"Unable to open PDF document: {type(exc).__name__}") from exc

        try:
            if doc.page_count == 0:
                raise ExtractionError("PDF contains zero pages.")
            if doc.needs_pass:
                raise ExtractionError("Encrypted or password-protected PDFs are not supported.")

            page_texts: List[str] = []
            has_images = False
            for page in doc:
                page_texts.append(page.get_text("text") or "")
                if page.get_images(full=False):
                    has_images = True

            raw_text = "\n".join(page_texts).strip()
            alnum_count = len(re.sub(r"[^A-Za-z0-9]", "", raw_text))
            is_scanned = alnum_count < 25 and has_images

            ocr_used = False
            ocr_provider_name: Optional[str] = None
            if is_scanned:
                png_pages: List[bytes] = []
                for page in doc:
                    pix = page.get_pixmap(dpi=200)
                    png_pages.append(pix.tobytes("png"))
                raw_text = self.ocr_provider.extract_text_from_images(png_pages)
                ocr_used = True
                ocr_provider_name = self.ocr_provider.provider_name
            elif alnum_count < 15:
                raise ExtractionError(
                    "PDF contains no extractable text or scanned image content."
                )

            return self.parse_invoice_text(
                raw_text,
                is_scanned=is_scanned,
                ocr_used=ocr_used,
                ocr_provider=ocr_provider_name,
            )
        finally:
            doc.close()

    def parse_invoice_text(
        self,
        raw_text: str,
        *,
        is_scanned: bool = False,
        ocr_used: bool = False,
        ocr_provider: Optional[str] = None,
    ) -> ExtractedInvoiceData:
        """Parse structured fields from extracted PDF text without fabricating missing values."""
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        warnings: List[str] = []

        invoice_number = _extract_first(
            raw_text,
            [
                r"(?:Invoice\s*(?:No\.?|Number|#)|INV\s*#)\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-_/]{2,})",
                r"\b(INV-[A-Z0-9\-]+)\b",
            ],
        )
        vendor_name = _extract_first(
            raw_text,
            [
                r"(?:Vendor(?:\s+Name)?|Supplier(?:\s+Name)?|From|Billed\s+From)\s*[:\-]\s*(.+)",
            ],
        )
        # Fallback: top company header line if not labeled and not "INVOICE"
        if not vendor_name and lines:
            first_line = lines[0]
            if not re.search(r"^(INVOICE|TAX INVOICE|BILL|STATEMENT)\b", first_line, re.IGNORECASE):
                if len(first_line) <= 100:
                    vendor_name = first_line
                    warnings.append("Vendor name inferred from document header line.")

        vendor_address = _extract_first(
            raw_text,
            [r"(?:Vendor\s+Address|Address|Remit\s+To)\s*[:\-]\s*(.+)"],
        )
        invoice_date = _extract_first(
            raw_text,
            [r"Invoice\s*Date\s*[:\-]\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2}[/\-][0-9]{1,2}[/\-][0-9]{2,4}|[A-Za-z]+\s+\d{1,2},\s*\d{4})"],
        )
        due_date = _extract_first(
            raw_text,
            [r"Due\s*Date\s*[:\-]\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2}[/\-][0-9]{1,2}[/\-][0-9]{2,4}|[A-Za-z]+\s+\d{1,2},\s*\d{4})"],
        )
        po_number = _extract_first(
            raw_text,
            [
                r"(?:Purchase\s+Order(?:\s+No\.?|\s+Number)?|PO\s*(?:No\.?|Number|#))\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-_/]{2,})",
                r"\b(PO-[A-Z0-9\-]+)\b",
            ],
        )
        payment_terms = _extract_first(
            raw_text,
            [r"Payment\s*Terms\s*[:\-]\s*(.+)"],
        )
        bank_last4 = _extract_first(
            raw_text,
            [
                r"(?:Bank\s*(?:Account)?\s*(?:Last\s*4|Ending\s*(?:in)?)|Account\s*Ending(?:\s*in)?|Acct\s*\*+)\s*[:\-]?\s*(?:\*{2,4}|x{2,4})?(\d{4})\b",
            ],
        )
        department = _extract_first(raw_text, [r"Department\s*[:\-]\s*(.+)"])
        cost_center = _extract_first(raw_text, [r"Cost\s*Center\s*[:\-]\s*(.+)"])
        submitted_by = _extract_first(raw_text, [r"Submitted\s*By\s*[:\-]\s*(.+)"])

        subtotal = _parse_amount(_extract_first(raw_text, [rf"Subtotal\s*[:\-]?\s*{_NUMBER_RE}"]))
        tax = _parse_amount(_extract_first(raw_text, [rf"(?:Sales\s+)?Tax(?:\s*\([^)]+\))?\s*[:\-]?\s*{_NUMBER_RE}"]))
        total_amount = _parse_amount(
            _extract_first(
                raw_text,
                [
                    rf"(?:Grand\s+Total|Invoice\s+Total|Total\s+Amount|Amount\s+Due|Balance\s+Due)\s*[:\-]?\s*{_NUMBER_RE}",
                    rf"^Total\s*[:\-]?\s*{_NUMBER_RE}",
                ],
            )
        )
        currency = _detect_currency(raw_text)
        line_items = _parse_line_items(lines)

        # Validation & warnings (never fabricate missing fields)
        if not invoice_number:
            warnings.append("Missing invoice number in extracted document.")
        if not vendor_name:
            warnings.append("Missing vendor name in extracted document.")
        if not po_number:
            warnings.append("Missing Purchase Order (PO) number.")
        if total_amount is None:
            warnings.append("Missing total invoice amount.")
        if not line_items:
            warnings.append("No structured line items could be extracted.")

        if subtotal is not None and tax is not None and total_amount is not None:
            expected_total = round(subtotal + tax, 2)
            if abs(expected_total - total_amount) > 0.05:
                warnings.append(
                    f"Inconsistent totals: subtotal ({subtotal:.2f}) + tax ({tax:.2f}) = {expected_total:.2f}, "
                    f"but total amount is {total_amount:.2f}."
                )

        if line_items and subtotal is not None:
            items_sum = round(sum(item.total for item in line_items), 2)
            if abs(items_sum - subtotal) > 0.05:
                warnings.append(
                    f"Line items sum ({items_sum:.2f}) does not match extracted subtotal ({subtotal:.2f})."
                )

        # Confidence calculation based on key extracted fields
        key_checks = [
            invoice_number is not None,
            vendor_name is not None,
            total_amount is not None,
            po_number is not None,
            invoice_date is not None,
            len(line_items) > 0,
        ]
        confidence = round(sum(1 for ok in key_checks if ok) / len(key_checks), 2)

        return ExtractedInvoiceData(
            invoice_number=invoice_number,
            vendor_name=vendor_name,
            vendor_address=vendor_address,
            invoice_date=invoice_date,
            due_date=due_date,
            subtotal=subtotal,
            tax=tax,
            total_amount=total_amount,
            currency=currency,
            po_number=po_number,
            payment_terms=payment_terms,
            bank_last4=bank_last4,
            department=department,
            cost_center=cost_center,
            submitted_by=submitted_by,
            line_items=line_items,
            raw_text=raw_text,
            is_scanned=is_scanned,
            ocr_used=ocr_used,
            ocr_provider=ocr_provider,
            confidence=confidence,
            warnings=warnings,
        )
