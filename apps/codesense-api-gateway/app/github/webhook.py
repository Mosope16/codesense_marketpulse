# apps/codesense-api-gateway/app/github/webhook.py
import hmac
import hashlib
from typing import Optional
from portfolio_shared.config import settings


def verify_signature(payload: bytes, signature_header: Optional[str], secret: Optional[str] = None) -> bool:
    """
    Verify GitHub webhook signature.

    Args:
        payload: Raw request body bytes
        signature_header: Value of X-Hub-Signature-256 header
        secret: Webhook secret (defaults to settings.github_webhook_secret)

    Returns:
        True if signature is valid, False otherwise
    """
    if not signature_header:
        return False

    if secret is None:
        secret = settings.github_webhook_secret

    if not secret:
        # If no secret configured, reject for security
        return False

    # GitHub sends signature as "sha256=<hex_digest>"
    if not signature_header.startswith("sha256="):
        return False

    expected_signature = signature_header[7:]  # Remove "sha256=" prefix

    # Compute HMAC-SHA256
    computed_signature = hmac.new(
        secret.encode("utf-8"),
        payload,
        hashlib.sha256
    ).hexdigest()

    # Use constant-time comparison to prevent timing attacks
    return hmac.compare_digest(computed_signature, expected_signature)