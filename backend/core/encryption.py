"""
AES-256-GCM encryption for documents at rest (NFR-2).
Key derivation via HKDF. Keys are stored in a KMS in production;
this module uses env-provided master key for dev.
"""

from __future__ import annotations

import os
import base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF


def _master_key() -> bytes:
    raw = os.getenv("MASTER_ENCRYPTION_KEY")
    if not raw:
        # Dev fallback — REPLACE in production with KMS
        raw = "dev-master-key-change-me-32bytes!!"
    # Ensure exactly 32 bytes
    return HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=b"catchy-finote-hig",
        info=b"document-encryption",
    ).derive(raw.encode())


def encrypt_bytes(plaintext: bytes, *, aad: bytes = b"") -> tuple[bytes, bytes, bytes]:
    """
    Returns (ciphertext, nonce, tag_included_ciphertext).
    AES-GCM: nonce 12 bytes, ciphertext includes tag.
    """
    aes = AESGCM(_master_key())
    nonce = os.urandom(12)
    ct = aes.encrypt(nonce, plaintext, aad or None)
    return ct, nonce, ct


def decrypt_bytes(ciphertext: bytes, nonce: bytes, *, aad: bytes = b"") -> bytes:
    aes = AESGCM(_master_key())
    return aes.decrypt(nonce, ciphertext, aad or None)


def b64e(b: bytes) -> str:
    return base64.b64encode(b).decode()


def b64d(s: str) -> bytes:
    return base64.b64decode(s)