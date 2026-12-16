"""
telebirr gateway — SRS FR-38 (Ethio Telecom mobile money).
Uses H5 app-based flow.
"""

import os

import httpx

from integrations.payment_gateway.base import PaymentGateway


class TelebirrGateway(PaymentGateway):
    name = "telebirr"
    BASE = "https://app.ethiotelecom.et:8050/api"

    def __init__(self):
        self.app_id = os.getenv("TELEBIRR_APP_ID", "")
        self.app_key = os.getenv("TELEBIRR_APP_KEY", "")
        if not self.app_id or not self.app_key:
            raise RuntimeError("TELEBIRR_APP_ID + TELEBIRR_APP_KEY required.")

    def create_intent(self, *, amount_minor, currency, reference, metadata=None) -> dict:
        payload = {
            "appId": self.app_id,
            "outTradeNo": reference,
            "totalFee": str(amount_minor / 100),
            "subject": "Catchy Finote-hig",
            "notifyUrl": os.getenv("TELEBIRR_CALLBACK_URL", ""),
            "returnUrl": os.getenv("TELEBIRR_RETURN_URL", ""),
        }
        with httpx.Client(timeout=20) as c:
            r = c.post(f"{self.BASE}/h5/preOrder", json=payload)
            r.raise_for_status()
            data = r.json()
        return {
            "gateway_txn_id": reference,
            "checkout_url": data.get("data", {}).get("toPayUrl"),
            "status": "pending",
            "raw": data,
        }

    def verify_webhook(self, *, headers, body) -> dict:
        import json
        try:
            data = json.loads(body)
        except Exception:
            return {"valid": False}
        ref = data.get("outTradeNo") or data.get("merchantOrderId")
        status = "success" if data.get("tradeStatus") in ("Completed", "SUCCESS") else "pending"
        return {
            "valid": True,
            "reference": ref,
            "status": status,
            "gateway_txn_id": ref,
        }