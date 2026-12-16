"""
Chapa gateway — SRS FR-38 (Ethiopian card/mobile money provider).
https://developer.chapa.co
"""

import os

import httpx
from core.logger import get_logger


from integrations.payment_gateway.base import PaymentGateway

log = get_logger(__name__)

class ChapaGateway(PaymentGateway):
    name = "chapa"
    BASE = "https://api.chapa.co/v1"

    def __init__(self):
        self.secret = os.getenv("CHAPA_SECRET_KEY", "")
        if not self.secret:
            raise RuntimeError("CHAPA_SECRET_KEY required.")

    def create_intent(self, *, amount_minor, currency, reference, metadata=None) -> dict:
        meta = metadata or {}

        # ---------- Customer info (required by Chapa) ----------
        email      = meta.get("email")
        first_name = meta.get("first_name")
        last_name  = meta.get("last_name")
        phone      = meta.get("phone_number")

        if not email or not first_name or not last_name:
            from core.exceptions import ValidationError
            raise ValidationError(
                "Chapa requires email, first_name, last_name. "
                f"Got email={email!r}, first_name={first_name!r}, last_name={last_name!r}"
            )

        # ---------- Build the payload ----------
        payload = {
            "amount": str(amount_minor / 100),
            "currency": currency,
            "tx_ref": reference,
            "email": email,
            "first_name": first_name,
            "last_name": last_name,
            "callback_url": os.getenv("CHAPA_CALLBACK_URL", ""),
            "return_url": os.getenv("CHAPA_RETURN_URL", ""),
            "meta": meta,
        }
        if phone:
            payload["phone_number"] = phone

        # ---------- Send request ----------
        with httpx.Client(timeout=20) as c:
            r = c.post(
                f"{self.BASE}/transaction/initialize",
                json=payload,
                headers={"Authorization": f"Bearer {self.secret}"},
            )

            # Parse body regardless of status so we can surface real messages
            try:
                body = r.json()
            except Exception:
                body = {"message": r.text or f"HTTP {r.status_code}"}

            log.debug("Chapa response %s: %s", r.status_code, body)

            # Translate non-2xx into app-level exceptions
            if r.status_code >= 400:
                from core.exceptions import ConflictError, ValidationError

                raw_msg = body.get("message", "Chapa request failed")
                # Chapa sometimes returns message as a dict: {"email": ["validation.email"]}
                if isinstance(raw_msg, dict):
                    flat = []
                    for k, v in raw_msg.items():
                        if isinstance(v, list):
                            flat.append(f"{k}: {', '.join(map(str, v))}")
                        else:
                            flat.append(f"{k}: {v}")
                    msg = "; ".join(flat)
                else:
                    msg = str(raw_msg)

                lower = msg.lower()

                if "used before" in lower or "duplicate" in lower:
                    raise ConflictError(f"Payment reference conflict: {msg}")
                if "validation" in lower or "required" in lower:
                    raise ValidationError(f"Chapa validation error: {msg}")
                if r.status_code == 401 or "unauthorized" in lower:
                    raise RuntimeError(f"Chapa auth error: {msg}")

                raise RuntimeError(f"Chapa error {r.status_code}: {msg}")

            # Success path
            data = body.get("data", {})

        return {
            "gateway_txn_id": reference,
            "checkout_url": data.get("checkout_url"),
            "status": "pending",
            "raw": data,
        }

    # def create_intent(self, *, amount_minor, currency, reference, metadata=None) -> dict:
    #     meta = metadata or {}

    #     # ---------- Customer info (required by Chapa) ----------
    #     email      = meta.get("email")
    #     first_name = meta.get("first_name")
    #     last_name  = meta.get("last_name")
    #     phone      = meta.get("phone_number")

    #     if not email or not first_name or not last_name:
    #         raise ValueError(
    #             "Chapa requires email, first_name, last_name. "
    #             f"Got: email={email!r}, first_name={first_name!r}, last_name={last_name!r}"
    #         )

    #     # ---------- Build the payload ----------
    #     payload = {
    #         "amount": str(amount_minor / 100),
    #         "currency": currency,
    #         "tx_ref": reference,
    #         "email": email,
    #         "first_name": first_name,
    #         "last_name": last_name,
    #         "callback_url": os.getenv("CHAPA_CALLBACK_URL", ""),
    #         "return_url": os.getenv("CHAPA_RETURN_URL", ""),
    #         "meta": meta,
    #     }
    #     if phone:
    #         payload["phone_number"] = phone

    #     # ---------- Send request ----------
    #     with httpx.Client(timeout=20) as c:
    #         r = c.post(
    #             f"{self.BASE}/transaction/initialize",
    #             json=payload,
    #             headers={"Authorization": f"Bearer {self.secret}"},
    #         )

    #         # Debug logging — remove once working
    #         print("Chapa status:", r.status_code)
    #         print("Chapa body:", r.text)

    #         r.raise_for_status()
    #         data = r.json().get("data", {})

    #     return {
    #         "gateway_txn_id": reference,
    #         "checkout_url": data.get("checkout_url"),
    #         "status": "pending",
    #         "raw": data,
    #     }

    def verify_webhook(self, *, headers, body) -> dict:
        # Chapa sends {trx_ref, status} as JSON
        import json
        try:
            data = json.loads(body)
        except Exception:
            return {"valid": False}
        ref = data.get("tx_ref") or data.get("trx_ref")
        status = "success" if data.get("status") == "success" else "pending"
        return {
            "valid": True,
            "reference": ref,
            "status": status,
            "gateway_txn_id": ref,
        }