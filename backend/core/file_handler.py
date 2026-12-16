"""
File storage abstraction — SRS FR-27, NFR-2.
Files are AES-256-GCM encrypted at rest.
"""

from __future__ import annotations

import hashlib
import os
import secrets
from pathlib import Path
from typing import BinaryIO

from flask import current_app,has_app_context

from core.encryption import b64d, b64e, decrypt_bytes, encrypt_bytes

ALLOWED_EXTENSIONS = {"pdf", "docx", "jpg", "jpeg", "png"}
MAX_SIZE_MB_DEFAULT = 25


def _platform_setting(key: str, default):
    try:
        from models.setting import get_setting
        return get_setting(key, default)
    except Exception:
        return default


def allowed_file(filename: str) -> bool:
    if "." not in filename:
        return False
    ext = filename.rsplit(".", 1)[-1].lower()
    configured = _platform_setting("document_allowed_types", sorted(ALLOWED_EXTENSIONS))
    if not isinstance(configured, (list, tuple, set)):
        configured = ALLOWED_EXTENSIONS
    extensions = {str(item).strip().lower().lstrip(".") for item in configured if str(item).strip()}
    return ext in extensions


def compute_checksum(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _local_root() -> Path:
    """
    Return the storage root directory.

    Reads STORAGE_ROOT from Flask config when inside an app context,
    falls back to the environment variable, then to ./storage.
    Creates the directory if it doesn't exist.
    """
    if has_app_context():
        raw = (
            current_app.config.get("STORAGE_ROOT")
            or os.getenv("STORAGE_ROOT")
            or "./storage"
        )
    else:
        raw = os.getenv("STORAGE_ROOT", "./storage")

    root = Path(raw).expanduser().resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def _safe_name(original: str) -> str:
    base = os.path.basename(original)
    ext = base.rsplit(".", 1)[-1].lower() if "." in base else ""
    token = secrets.token_urlsafe(16).replace("-", "").replace("_", "")
    return f"{token}.{ext}" if ext else token


def save_file(
    *,
    owner_id: str,
    file_obj: BinaryIO,
    original_filename: str,
    case_id: str | None = None,
) -> dict:
    """
    Encrypt + write a file. Returns metadata incl. `encryption_nonce` (b64).
    """
    if not allowed_file(original_filename):
        raise ValueError(f"File type not allowed: {original_filename}")

    plaintext = file_obj.read()
    size_mb = len(plaintext) / (1024 * 1024)
    configured_max = _platform_setting(
        "document_max_size_mb",
        current_app.config.get("DOCUMENT_MAX_SIZE_MB", MAX_SIZE_MB_DEFAULT),
    )
    max_mb = configured_max if isinstance(configured_max, (int, float)) and not isinstance(configured_max, bool) and configured_max > 0 else MAX_SIZE_MB_DEFAULT
    if size_mb > max_mb:
        raise ValueError(f"File exceeds {max_mb} MB limit.")

    checksum = compute_checksum(plaintext)

    # Encrypt at rest
    ciphertext, nonce,tag = encrypt_bytes(plaintext, aad=checksum.encode())

    ext = original_filename.rsplit(".", 1)[-1].lower()
    stored_name = _safe_name(original_filename)

    folder = _local_root() / owner_id
    if case_id:
        folder = folder / case_id
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / stored_name
    target.write_bytes(ciphertext)

    return {
        "storage_url": str(target),
        "file_name": original_filename,
        "file_type": ext,
        "file_size_bytes": len(plaintext),
        "checksum": checksum,
        "encryption_nonce": b64e(nonce),
    }


def read_file(storage_url: str, *, nonce_b64: str | None, checksum: str | None = None) -> bytes:
    """
    Decrypt file from storage. Nonce + checksum are required for AES-GCM AAD.
    """
    path = Path(storage_url)
    if not path.exists():
        raise FileNotFoundError(storage_url)

    data = path.read_bytes()
    if not nonce_b64:
        # Legacy unencrypted file — return as-is
        return data

    aad = checksum.encode() if checksum else None
    return decrypt_bytes(data, b64d(nonce_b64), aad=aad)


def delete_file(storage_url: str) -> bool:
    path = Path(storage_url)
    if path.exists():
        path.unlink()
        return True
    return False
