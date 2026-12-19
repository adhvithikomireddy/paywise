"""Secure PDF upload validation and safe storage utilities."""

import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Tuple

from fastapi import UploadFile

from app.utils.exceptions import FileTooLargeError, FileValidationError

UPLOAD_CHUNK_SIZE = 1024 * 1024  # 1 MB
PDF_SIGNATURE = b"%PDF-"
ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/x-pdf",
    "application/octet-stream",  # Verified strictly against %PDF- magic bytes below
}
_SAFE_STEM_RE = re.compile(r"[^A-Za-z0-9_-]+")


async def read_upload_bytes_limited(
    file: UploadFile,
    max_size_bytes: int,
    chunk_size: int = UPLOAD_CHUNK_SIZE,
) -> bytes:
    """Read an uploaded file in fixed-size chunks, aborting as soon as max_size_bytes is exceeded."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > max_size_bytes:
            max_mb = round(max_size_bytes / (1024 * 1024), 2)
            raise FileTooLargeError(f"File exceeds maximum allowed size of {max_mb} MB.")
        chunks.append(chunk)
    return b"".join(chunks)


def validate_and_save_pdf(
    content: bytes,
    original_filename: str | None,
    content_type: str | None,
    upload_dir: Path,
    max_size_bytes: int,
) -> Tuple[str, Path]:
    """Validate uploaded PDF bytes, prevent path traversal, and save with a unique safe filename."""
    if not content:
        raise FileValidationError("Uploaded file is empty.")

    if len(content) > max_size_bytes:
        max_mb = round(max_size_bytes / (1024 * 1024), 2)
        raise FileTooLargeError(f"File exceeds maximum allowed size of {max_mb} MB.")

    filename = (original_filename or "").strip()
    if not filename:
        raise FileValidationError("Filename is required.")

    # Strip any directory components to prevent path traversal
    base_name = Path(filename).name
    if Path(base_name).suffix.lower() != ".pdf":
        raise FileValidationError("Only .pdf files are supported.")

    mime = (content_type or "").split(";")[0].strip().lower()
    if mime and mime not in ALLOWED_MIME_TYPES:
        raise FileValidationError(f"Unsupported MIME type '{mime}'. Expected application/pdf.")

    if not content.startswith(PDF_SIGNATURE):
        raise FileValidationError("Invalid PDF signature. File is not a valid PDF document.")

    safe_stem = _SAFE_STEM_RE.sub("_", Path(base_name).stem).strip("_")[:40] or "invoice"
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    unique_name = f"{timestamp}_{uuid.uuid4().hex[:10]}_{safe_stem}.pdf"

    resolved_dir = upload_dir.resolve()
    resolved_dir.mkdir(parents=True, exist_ok=True)
    target_path = (resolved_dir / unique_name).resolve()

    if resolved_dir not in target_path.parents:
        raise FileValidationError("Invalid upload destination path.")

    target_path.write_bytes(content)
    return base_name, target_path
