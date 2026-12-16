"""
Payment gateway factory + webhook signature verification.

Public API:
- get_payment_gateway(method)             → gateway instance
- verify_gateway_webhook(gateway, headers, body) → parsed + verified webhook
- parse_dev_webhook(body)                 → dev/test simulator payload
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
from typing import Any

from core.logger import get_logger
from integrations.payment_gateway.base import PaymentGateway

log = get_logger(__name__)


# ==================================================================
# Gateway factory (SRS FR-38)
# ==================================================================
def get_payment_gateway(method: str) -> PaymentGateway:
    """
    Return the configured gateway for a payment method.

    method:
        "card"          → DEFAULT_CARD_GATEWAY  ("stripe" | "chapa")
        "mobile_money"  → DEFAULT_MM_GATEWAY    ("telebirr" | "chapa")
        "bank"          → ChapaGateway
    """
    if method == "card":
        provider = os.getenv("DEFAULT_CARD_GATEWAY", "stripe").lower()
        if provider == "chapa":
            from integrations.payment_gateway.chapa_gateway import ChapaGateway
            return ChapaGateway()
        from integrations.payment_gateway.stripe_gateway import StripeGateway
        return StripeGateway()

    if method == "mobile_money":
        provider = os.getenv("DEFAULT_MM_GATEWAY", "telebirr").lower()
        if provider == "chapa":
            from integrations.payment_gateway.chapa_gateway import ChapaGateway
            return ChapaGateway()
        from integrations.payment_gateway.telebirr_gateway import TelebirrGateway
        return TelebirrGateway()

    if method == "bank":
        from integrations.payment_gateway.chapa_gateway import ChapaGateway
        return ChapaGateway()

    raise ValueError(f"Unsupported payment method: {method}")


# ==================================================================
# Webhook signature verification (per gateway)
# ==================================================================
def _verify_stripe(headers: dict, body: bytes) -> dict:
    """Stripe signs with `Stripe-Signature` header (HMAC-SHA256)."""
    try:
        import stripe
    except ImportError:
        return {"valid": False, "reason": "stripe_sdk_missing"}

    secret = os.getenv("STRIPE_WEBHOOK_SECRET", "")
    if not secret:
        return {"valid": False, "reason": "stripe_webhook_secret_missing"}

    sig = headers.get("Stripe-Signature") or headers.get("stripe-signature") or ""
    try:
        event = stripe.Webhook.construct_event(body, sig, secret)
    except Exception as e:
        log.warning("Stripe webhook verify failed: %s", e)
        return {"valid": False, "reason": str(e)}

    pi = event["data"]["object"]
    return {
        "valid": True,
        "reference": (pi.get("metadata") or {}).get("reference"),
        "status": "success" if event["type"] == "payment_intent.succeeded" else "pending",
        "gateway_txn_id": pi.get("id"),
    }


def _verify_chapa(headers: dict, body: bytes) -> dict:
    """
    Chapa sends plain JSON with `trx_ref` + `status`.
    Optionally verifies a `Chapa-Signature` HMAC header if configured.
    """
    try:
        data: dict[str, Any] = json.loads(body)
    except Exception:
        return {"valid": False, "reason": "invalid_json"}

    secret = os.getenv("CHAPA_WEBHOOK_SECRET", "")
    if secret:
        provided = headers.get("Chapa-Signature") or headers.get("chapa-signature") or ""
        expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(provided, expected):
            return {"valid": False, "reason": "signature_mismatch"}

    ref = data.get("tx_ref") or data.get("trx_ref")
    status = "success" if data.get("status") == "success" else "pending"
    return {
        "valid": True,
        "reference": ref,
        "status": status,
        "gateway_txn_id": ref,
    }


def _verify_telebirr(headers: dict, body: bytes) -> dict:
    """Telebirr sends JSON `{outTradeNo, tradeStatus}`."""
    try:
        data = json.loads(body)
    except Exception:
        return {"valid": False, "reason": "invalid_json"}

    secret = os.getenv("TELEBIRR_WEBHOOK_SECRET", "")
    if secret:
        provided = headers.get("Telebirr-Signature") or ""
        expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(provided, expected):
            return {"valid": False, "reason": "signature_mismatch"}

    ref = data.get("outTradeNo") or data.get("merchantOrderId")
    status = "success" if data.get("tradeStatus") in ("Completed", "SUCCESS") else "pending"
    return {
        "valid": True,
        "reference": ref,
        "status": status,
        "gateway_txn_id": ref,
    }


_GATEWAY_VERIFIERS = {
    "stripe": _verify_stripe,
    "chapa": _verify_chapa,
    "telebirr": _verify_telebirr,
}


def verify_gateway_webhook(gateway: str, headers: dict, body: bytes) -> dict:
    """Dispatch to the correct verifier by gateway name."""
    verifier = _GATEWAY_VERIFIERS.get((gateway or "").lower())
    if not verifier:
        return {"valid": False, "reason": f"unknown_gateway:{gateway}"}
    return verifier(headers, body)


# ==================================================================
# Dev/test simulator parser
# ==================================================================
def parse_dev_webhook(body: bytes) -> dict:
    """
    Dev/test path — accepts the simplified simulator payload:
      { "payment_reference": "PAY-...",
        "status": "success|failed|pending",
        "gateway_txn_id": "...",
        "failure_reason": "..." }
    Only used when WEBHOOK_VERIFY_SIGNATURE=false.
    """
    try:
        data = json.loads(body)
    except Exception:
        return {"valid": False, "reason": "invalid_json"}

    ref = data.get("payment_reference")
    status = data.get("status")
    if not ref or status not in ("success", "failed", "pending"):
        return {"valid": False, "reason": "missing_fields"}

    return {
        "valid": True,
        "reference": ref,
        "status": status,
        "gateway_txn_id": data.get("gateway_txn_id"),
        "failure_reason": data.get("failure_reason"),
    }


__all__ = [
    "PaymentGateway",
    "get_payment_gateway",
    "verify_gateway_webhook",
    "parse_dev_webhook",
]