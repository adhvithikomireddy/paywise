"""Modular OCR provider interface for scanned PDF invoice pages."""

import io
import shutil
import subprocess
import tempfile
from abc import ABC, abstractmethod
from pathlib import Path
from typing import List

from app.utils.exceptions import ExtractionError
from app.utils.logger import get_logger

logger = get_logger(__name__)


class OCRProvider(ABC):
    """Abstract OCR interface so OCR engines can be swapped independently."""

    provider_name: str = "base"

    @abstractmethod
    def extract_text_from_images(self, images_png: List[bytes]) -> str:
        """Extract text from a list of PNG-encoded PDF page images."""


class DisabledOCRProvider(OCRProvider):
    """Default OCR provider when OCR is not configured."""

    provider_name = "none"

    def extract_text_from_images(self, images_png: List[bytes]) -> str:
        raise ExtractionError(
            "Scanned PDF detected, but no OCR provider is configured. "
            "Set OCR_PROVIDER=tesseract (with Tesseract installed) to process scanned PDFs.",
            details={"ocr_provider": self.provider_name, "is_scanned": True},
        )


class TesseractOCRProvider(OCRProvider):
    """OCR provider backed by the Tesseract CLI binary."""

    provider_name = "tesseract"

    def __init__(self, tesseract_cmd: str = "") -> None:
        self.tesseract_cmd = tesseract_cmd.strip() or shutil.which("tesseract") or ""

    def extract_text_from_images(self, images_png: List[bytes]) -> str:
        if not self.tesseract_cmd or not Path(self.tesseract_cmd).exists():
            raise ExtractionError(
                "Tesseract OCR is configured but the tesseract executable was not found.",
                details={"ocr_provider": self.provider_name},
            )

        texts: List[str] = []
        with tempfile.TemporaryDirectory() as tmpdir:
            for idx, png_bytes in enumerate(images_png):
                img_path = Path(tmpdir) / f"page_{idx}.png"
                img_path.write_bytes(png_bytes)
                result = subprocess.run(
                    [self.tesseract_cmd, str(img_path), "stdout", "--psm", "6"],
                    capture_output=True,
                    text=True,
                    timeout=30,
                    check=False,
                )
                if result.returncode != 0:
                    logger.warning("Tesseract OCR failed on page %s: %s", idx, result.stderr.strip())
                    continue
                if result.stdout:
                    texts.append(result.stdout.strip())

        combined = "\n".join(texts).strip()
        if not combined:
            raise ExtractionError(
                "OCR completed but extracted no readable text from the scanned PDF.",
                details={"ocr_provider": self.provider_name},
            )
        return combined


class MockOCRProvider(OCRProvider):
    """Deterministic test OCR provider for scanned PDF test cases (never for production use)."""

    provider_name = "mock"

    def __init__(self, canned_text: str = "") -> None:
        self.canned_text = canned_text

    def extract_text_from_images(self, images_png: List[bytes]) -> str:
        from PIL import Image

        # Verify incoming image bytes are valid PNG frames
        for raw in images_png:
            Image.open(io.BytesIO(raw)).verify()

        if self.canned_text:
            return self.canned_text
        raise ExtractionError(
            "Mock OCR provider invoked without sample text.",
            details={"ocr_provider": self.provider_name, "is_mock": True},
        )


def get_ocr_provider(provider_name: str, tesseract_cmd: str = "") -> OCRProvider:
    """Instantiate the configured OCR provider."""
    normalized = (provider_name or "none").strip().lower()
    if normalized == "tesseract":
        return TesseractOCRProvider(tesseract_cmd=tesseract_cmd)
    if normalized == "mock":
        return MockOCRProvider()
    return DisabledOCRProvider()
