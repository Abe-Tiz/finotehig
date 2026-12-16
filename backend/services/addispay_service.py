import requests
import uuid
import time
import hmac
import hashlib
import re
import base64
from flask import current_app
from datetime import datetime, timezone
from config.base import BaseConfig
from core.logger import get_logger
from core.database import get_collection
from core.collections import Collections
from core.exceptions import ValidationError
from core.payment_exceptions import handle_addispay_error

log = get_logger(__name__)


def _request_error_message(exc):
    status = getattr(getattr(exc, "response", None), "status_code", None)
    return f"Provider request failed{f' (HTTP {status})' if status else ''}."

class AddisPayService:
    def __init__(self):
        self.base_url = BaseConfig.ADDISPAY_BASE_URL
        self.api_key = BaseConfig.ADDISPAY_API_KEY
        self.headers = {"Content-Type": "application/json", "Accept": "application/json", "Auth": self.api_key}

    def _audit_log(self, action, payload, response=None, error=None):
        sensitive_keys = {"account_number", "customer_account", "customer_name", "phone", "mobile", "email", "first_name", "last_name", "signature", "authorization", "token", "api_key", "secret"}

        def redact(value):
            if isinstance(value, dict):
                return {key: ("<redacted>" if key.lower() in sensitive_keys or any(term in key.lower() for term in ("phone", "mobile", "email", "account", "token", "secret", "signature", "authorization")) else redact(item))
                        for key, item in value.items()}
            if isinstance(value, list):
                return [redact(item) for item in value[:100]]
            if isinstance(value, str) and len(value) > 500:
                return value[:500] + "…"
            return value

        audit_doc = {
            "_id": uuid.uuid4().hex, 
            "action": action,
            "request_payload": redact(payload),
            "response_payload": redact(response),
            "error": error, 
            "timestamp": datetime.now(timezone.utc)
        }
        try:
            get_collection(Collections.PAYMENT_AUDIT_LOGS).insert_one(audit_doc)
        except Exception:
            # Provider calls must not fail because the secondary audit sink is unavailable.
            log.exception("Failed to write AddisPay API audit record for %s", action)

    def _process_response(self, response, action, payload):
        """Helper to process AddisPay responses and handle errors."""
        try:
            res_json = response.json()
        except ValueError:
            self._audit_log(action, payload, error=f"Non-JSON provider response (HTTP {response.status_code})")
            raise ValidationError("AddisPay returned an invalid response format.")

        provider_code = res_json.get("status_code")
        http_ok = 200 <= response.status_code < 300
        provider_failed = (
            str(res_json.get("status", "")).lower() in {"failure", "failed", "error"}
            or res_json.get("success") is False
            or (provider_code is not None and provider_code not in [200, 201, 900, 902])
        )
        if not http_ok or provider_failed:
            self._audit_log(action, payload, res_json, error=f"HTTP {response.status_code}")
            handle_addispay_error({**res_json, "status_code": provider_code or response.status_code})

        # If successful, log and return
        self._audit_log(action, payload, res_json)
        return res_json

    def calculate_dynamic_beneficiaries(self, total_amount: float, lawyer_profile: dict) -> list:
        """
        Dynamically calculates the split between the platform and the lawyer
        using the lawyer's schema ('phone') for mobile wallet payout.
        """
        try:
            lawyer_share_percentage = float(lawyer_profile.get("commission_rate", 0.85))
        except (TypeError, ValueError):
            lawyer_share_percentage = 0.85
        lawyer_share_percentage = min(1.0, max(0.0, lawyer_share_percentage))
        
        lawyer_amount = round(total_amount * lawyer_share_percentage, 2)
        platform_amount = round(total_amount - lawyer_amount, 2)
        
        beneficiaries = []
        
        # Extract phone from your schema ('phone', with fallbacks)
        lawyer_phone = (
            lawyer_profile.get("phone") or 
            lawyer_profile.get("telebirr_phone") or 
            lawyer_profile.get("bank_account_number")
        )
        
        if lawyer_phone:
            beneficiaries.append({
                "account_number": str(lawyer_phone),
                "amount": lawyer_amount,
                "payment_method": lawyer_profile.get("preferred_payment_method", "telebirr"),
                "account_name": lawyer_profile.get("full_name") or lawyer_profile.get("display_name") or "Lawyer Payout"
            })
            
        # Platform Commission Beneficiary
        platform_account = getattr(BaseConfig, "PLATFORM_RECEIVING_ACCOUNT", None)
        if platform_account and platform_amount > 0:
            beneficiaries.append({
                "account_number": str(platform_account),
                "amount": platform_amount,
                "payment_method": "telebirr",
                "account_name": "Catchy Finote-hig Platform"
            })
            
        return beneficiaries

    def create_order(self, **kwargs):
        endpoint = f"{self.base_url}/checkout-api/v2/create-order"
        timestamp = str(int(time.time() * 1000))
        unique_suffix = uuid.uuid4().hex[:8].upper()
        
        tx_ref = f"LEGAL-{timestamp}-{unique_suffix}"

        payload = {
            "data": {
                "redirect_url": str(kwargs.get("redirect_url") or "").strip(),
                "success_callback_url": str(kwargs.get("success_callback_url") or "").strip(),
                "error_callback_url": str(kwargs.get("error_callback_url") or "").strip(),
                "order_reason": kwargs["order_reason"],
                "currency": kwargs.get("currency", "ETB"),
                "email": kwargs["email"],
                "first_name": kwargs["first_name"],
                "last_name": kwargs["last_name"],
                "nonce": tx_ref,
                "order_detail": kwargs.get("order_detail", {"amount": kwargs["total_amount"], "description": "Legal service payment"}),
                "account_number": str(kwargs.get("account_number", "")),
                "session_expired": str(kwargs.get("session_expired", "5000")),
                "total_amount": kwargs["total_amount"],
                "tx_ref": tx_ref,
            },
            "message": kwargs.get("message", "Payment for legal services")
        }
        if kwargs.get("beneficiaries"):
            payload["data"]["beneficiaries"] = kwargs["beneficiaries"]
        try:
            response = requests.post(endpoint, json=payload, headers=self.headers, timeout=20)
            return self._process_response(response, "create_order", payload)
        except requests.RequestException as e:
            error_msg = _request_error_message(e)
            self._audit_log("create_order", payload, error=error_msg)
            raise ValidationError(f"Failed to create order with AddisPay: {error_msg}")

    def initiate_payment(self, *, order_uuid, account_number, total_amount, payment_provider):
        endpoint = f"{self.base_url}/checkout-api/v2/payment/initiate-payment"
        payload = {"uuid": order_uuid, "account_number": account_number, "total_amount": total_amount, "payment_provider": payment_provider}
        try:
            response = requests.post(endpoint, json=payload, headers=self.headers, timeout=20)
            return self._process_response(response, "initiate_payment", payload)
        except requests.RequestException as e:
            error_msg = _request_error_message(e)
            self._audit_log("initiate_payment", payload, error=error_msg)
            raise ValidationError(f"Failed to initiate payment: {error_msg}")

    def get_order_status(self, order_uuid: str) -> dict:
        """
        Query order status directly from AddisPay v2 checkout API.
        Used for fallback reconciliation and frontend verification redirects.
        """
        return self._get_provider_resource(
            f"{self.base_url}/checkout-api/v1/transaction/check-status",
            "get_order_status", {"uuid": order_uuid}, {"order_uuid": order_uuid},
        )

    def get_order_details(self, order_uuid: str) -> dict:
        """Fetch AddisPay order details using its documented UUID query."""
        return self._get_provider_resource(
            f"{self.base_url}/checkout-api/v2/get-order",
            "get_order_details", {"uuid": order_uuid}, {"uuid": order_uuid},
        )

    def get_receipt(self, order_uuid: str) -> dict:
        """Fetch the receipt for an AddisPay order UUID."""
        audit_payload = {"uuid": order_uuid}
        # The developer portal currently spells this endpoint "recipt"; try
        # that documented path first, then the conventional spelling because
        # some deployed API versions expose the corrected route only.
        for path in ("get-recipt", "get-receipt"):
            endpoint = f"{self.base_url}/checkout-api/v2/{path}"
            try:
                response = requests.get(endpoint, params=audit_payload, headers=self.headers, timeout=20)
                if response.status_code == 404 and path == "get-recipt":
                    continue
                content_type = response.headers.get("Content-Type", "application/octet-stream").split(";")[0].strip()
                if "json" in content_type.lower():
                    return self._process_response(response, "get_receipt", audit_payload)
                if not 200 <= response.status_code < 300:
                    self._audit_log("get_receipt", audit_payload, error=f"HTTP {response.status_code}")
                    raise ValidationError(f"AddisPay receipt request failed (HTTP {response.status_code}).")
                is_pdf = content_type == "application/pdf" or response.content.startswith(b"%PDF-")
                if is_pdf:
                    content_type = "application/pdf"
                    content = base64.b64encode(response.content).decode("ascii")
                    result = {"content_type": content_type, "encoding": "base64", "content": content}
                else:
                    result = {"content_type": content_type, "encoding": "text", "content": response.text}
                self._audit_log("get_receipt", audit_payload, {"content_type": content_type, "receipt_received": True})
                return result
            except requests.RequestException as e:
                message = _request_error_message(e)
                self._audit_log("get_receipt", audit_payload, error=message)
                raise ValidationError(f"AddisPay receipt request failed: {message}")
        # Keep the receipt view useful when this merchant/API version has no
        # receipt route: return the provider's authoritative transaction data,
        # clearly marked as a status-based fallback rather than a receipt file.
        status_result = self.get_order_status(order_uuid)
        if isinstance(status_result, dict) and isinstance(status_result.get("data"), dict):
            result = {
                "receipt_available": False,
                "source": "transaction_status_fallback",
                "notice": "AddisPay receipt endpoint returned 404; showing transaction data instead.",
                "data": status_result["data"],
            }
            self._audit_log("get_receipt", audit_payload, {"fallback": "transaction_status", "receipt_available": False})
            return result
        self._audit_log("get_receipt", audit_payload, error="Receipt endpoints returned 404 and status fallback had no data")
        raise ValidationError("AddisPay has no receipt available for this order.")

    def _get_provider_resource(self, endpoint: str, action: str, params: dict, audit_payload: dict) -> dict:
        try:
            response = requests.get(endpoint, params=params, headers=self.headers, timeout=15)
            return self._process_response(response, action, audit_payload)
        except requests.RequestException as e:
            message = _request_error_message(e)
            self._audit_log(action, audit_payload, error=message)
            raise ValidationError(f"AddisPay {action} failed: {message}")

    def refund(self, *, transaction_id: str, amount: float, reason: str) -> dict:
        """Refund a supported AddisPay transaction to its original payer."""
        endpoint = f"{self.base_url}/checkout-api/v2/refund"
        payload = {"transaction_id": transaction_id, "amount": amount, "reason": reason}
        return self._post_financial_action(endpoint, "refund", payload)

    def reverse(self, *, transaction_id: str, reason: str) -> dict:
        """Reverse a supported AddisPay transaction to its original payer."""
        endpoint = f"{self.base_url}/checkout-api/v2/reversal"
        payload = {"transaction_id": transaction_id, "reason": reason}
        return self._post_financial_action(endpoint, "reversal", payload)

    def _post_financial_action(self, endpoint: str, action: str, payload: dict) -> dict:
        try:
            response = requests.post(endpoint, json=payload, headers=self.headers, timeout=20)
            return self._process_response(response, action, payload)
        except requests.RequestException as e:
            error_msg = _request_error_message(e)
            self._audit_log(action, payload, error=error_msg)
            raise ValidationError(f"AddisPay {action} failed: {error_msg}")

    def verify_webhook_signature(self, payload_body: bytes, signature: str) -> bool:
        """Verify AddisPay's legacy secret-prefix signature or a raw-body HMAC."""
        if BaseConfig.ADDISPAY_BYPASS_SIGNATURE:
            if current_app.config.get("DEBUG") or current_app.config.get("TESTING"):
                log.warning("Webhook signature verification bypass is enabled in a non-production environment.")
                return True
            log.error("Ignoring ADDISPAY_BYPASS_SIGNATURE because the application is not in debug/testing mode.")
            return False

        secret = str(getattr(BaseConfig, "ADDISPAY_WEBHOOK_SECRET", "") or "").strip()
        signature = str(signature or "").strip().lower()
        if not secret or not signature:
            return False

        # Preserve the AddisPay prefix signature scheme used by the previous
        # working integration (secret + provider transaction identifier).
        # Compare case-insensitively because these signatures are hex strings.
        if signature.startswith(secret.lower()):
            log.info("Webhook signature verified with the AddisPay prefix scheme.")
            return True

        # Some observed AddisPay deliveries append an order UUID after an HMAC
        # digest. Strip only that strictly shaped suffix before HMAC comparison.
        supplied = signature
        if "-" in supplied:
            match = re.fullmatch(r"([0-9a-f]{64}|[0-9a-f]{128})-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})", supplied)
            if match:
                supplied = match.group(1)
        supplied = supplied.removeprefix("sha256=").removeprefix("sha512=")
        candidates = (
            hmac.new(secret.encode(), payload_body, hashlib.sha256).hexdigest(),
            hmac.new(secret.encode(), payload_body, hashlib.sha512).hexdigest(),
        )
        return any(hmac.compare_digest(candidate, supplied) for candidate in candidates)


