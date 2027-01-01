# apps/codesense-api-gateway/app/review/crypto.py
"""Symmetric encryption helpers for per-installation secrets (e.g. BYOK LLM API keys)."""
import base64
import hashlib

from cryptography.fernet import Fernet
from portfolio_shared.config import settings


def _get_fernet() -> Fernet:
    raw = (settings.encryption_key or settings.jwt_secret_key).encode("utf-8")
    key = base64.urlsafe_b64encode(hashlib.sha256(raw).digest())
    return Fernet(key)


def encrypt_secret(plaintext: str) -> str:
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> str:
    return _get_fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")
