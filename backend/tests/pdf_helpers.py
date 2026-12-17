"""Helper utilities for generating synthetic digital and scanned PDFs in tests."""

import io
from typing import List

import pymupdf as fitz
from PIL import Image, ImageDraw


def build_digital_pdf_bytes(lines: List[str]) -> bytes:
    """Create a valid digital PDF containing selectable text lines."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    y = 50
    for line in lines:
        page.insert_text((45, y), line, fontsize=10.5, fontname="helv")
        y += 16
        if y > 750:
            page = doc.new_page(width=612, height=792)
            y = 50
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def build_scanned_pdf_bytes() -> bytes:
    """Create an image-only PDF with zero selectable text to trigger OCR."""
    img = Image.new("RGB", (600, 400), color="white")
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 580, 380], outline="black", width=2)
    draw.text((40, 40), "SCANNED INVOICE IMAGE", fill="black")

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    png_bytes = buf.getvalue()

    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_image(fitz.Rect(40, 40, 560, 400), stream=png_bytes)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def build_empty_text_pdf_bytes() -> bytes:
    """Create a valid PDF with a blank page and no text or images."""
    doc = fitz.open()
    doc.new_page(width=612, height=792)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes
