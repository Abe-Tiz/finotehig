"""Stripe gateway — SRS FR-38 (card payments)."""

import os

import stripe

from integrations.payment_gateway.base import PaymentGateway

stripe.api_key = os.getenv("STRIPE_SECRET_KEY", "")


class StripeGateway(PaymentGateway):
    name = "stripe"

    def create_intent(self, *, amount_minor, currency, reference, metadata=None) -> dict:
        intent = stripe.PaymentIntent.create(
            amount=amount_minor,
            currency=currency.lower(),
            metadata={"reference": reference, **(metadata or {})},
            automatic_payment_methods={"enabled": True},
        )
        return {
            "gateway_txn_id": intent.id,
            "client_secret": intent.client_secret,
            "status": intent.status,
            "checkout_url": None,
            "raw": intent.to_dict_recursive(),
        }

    def verify_webhook(self, *, headers, body) -> dict:
        secret = os.getenv("STRIPE_WEBHOOK_SECRET", "")
        sig = headers.get("Stripe-Signature", "")
        try:
            event = stripe.Webhook.construct_event(body, sig, secret)
        except Exception:
            return {"valid": False}
        pi = event["data"]["object"]
        return {
            "valid": True,
            "reference": (pi.get("metadata") or {}).get("reference"),
            "status": "success" if event["type"] == "payment_intent.succeeded" else "pending",
            "gateway_txn_id": pi.get("id"),
        }