"""
Payment service — SRS §3.5 (FR-35 → FR-47).
Guarantees:
  - One-time only (FR-36) — no recurring logic exists.
  - Immutability after full payment (FR-37, FR-47).
  - Respects global toggle (FR-45).
  - Wallet reconciliation (FR-44).
"""

from __future__ import annotations

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError,
    ImmutableResourceError,
    NotFoundError,
    PaymentsDisabledError,
    PermissionDeniedError,
    ValidationError,
)
from core.feature_flags import SCOPE_GLOBAL, is_payments_enabled
from core.logger import get_logger
from models.invoice import (
    find_invoice,
    record_payment_on_invoice,
    list_payments_for_invoice as _list_inv_payments,
)
from models.payment import (
    create_payment,
    find_payment,
    list_payments,
    mark_failed,
    mark_success,
)
from models.user import find_by_id
from integrations.payment_gateway import get_payment_gateway

log = get_logger(__name__)


# ==================================================================
# Initiate a payment (one-time)
# ==================================================================
def initiate_payment(
    *,
    invoice_id: str,
    payer_id: str,
    amount_minor: int,
    method: str,
    actor_id: str,
    roles: list[str],
) -> dict:
    """
    Start a one-time payment against an invoice.
    - Rejects if payments globally disabled (FR-45).
    - Rejects if invoice is immutable (FR-37, FR-47).
    - Rejects if amount exceeds remaining (FR-47).
    - Saves payment with status `initiated`.
    - For wallet method: debits immediately via wallet_service.
    - For gateway methods: returns gateway intent payload.
    """
    if not is_payments_enabled(SCOPE_GLOBAL):
        raise PaymentsDisabledError()

    inv = find_invoice(invoice_id)
    if not inv:
        raise NotFoundError("Invoice not found.")
    if inv.get("is_immutable"):
        raise ImmutableResourceError("This invoice is fully paid and immutable (FR-47).")

    if "admin" not in roles and str(inv["payer_id"]) != str(payer_id):
        raise PermissionDeniedError("You are not the payer of this invoice.")

    remaining = int(inv["total_minor"]) - int(inv.get("amount_paid_minor", 0))
    if remaining <= 0:
        raise BusinessRuleError("Invoice already fully paid.")
    if amount_minor <= 0:
        raise ValidationError("amount_minor must be positive.")
    if amount_minor > remaining:
        raise BusinessRuleError(
            f"Amount exceeds remaining balance ({remaining} minor units)."
        )

    # Wallet method — debit immediately
    if method == "wallet":
        from services.wallet_service import debit_for_payment

        payment = create_payment(
            invoice_id=invoice_id,
            payer_id=payer_id,
            amount_minor=amount_minor,
            currency=inv["currency"],
            method="wallet",
            status="initiated",
        )
        try:
            debit_for_payment(
                user_id=payer_id,
                amount_minor=amount_minor,
                payment_id=payment["_id"],
                description=f"Payment for invoice {inv['invoice_number']}",
                actor_id=actor_id,
            )
        except Exception as e:
            mark_failed(payment_id=payment["_id"], reason=str(e))
            raise

        finalized = _finalize_successful_payment(payment["_id"], actor_id)
        return finalized

    # Gateway methods
    gateway = get_payment_gateway(method)
    # intent = gateway.create_intent(
    #     amount_minor=amount_minor,
    #     currency=inv["currency"],
    #     reference=f"INV-{inv['invoice_number']}",
    # )


    # Fetch payer for Chapa/Stripe customer info

    payer = find_by_id(payer_id) or {}
    full_name = (payer.get("full_name") or "Catchy User").strip()
    parts = full_name.split(" ", 1)
    first_name = parts[0]
    last_name = parts[1] if len(parts) > 1 else "User"

    intent = gateway.create_intent(
        amount_minor=amount_minor,
        currency=inv["currency"],
        reference=f"INV-{inv['invoice_number']}",
        metadata={
            "email": payer.get("email") or "customer@catchyfinote.com",
            "first_name": first_name,
            "last_name": last_name,
            "description": f"Payment for invoice {inv['invoice_number']}",
            "invoice_id": str(inv["_id"]),
        },
    )

    payment = create_payment(
        invoice_id=invoice_id,
        payer_id=payer_id,
        amount_minor=amount_minor,
        currency=inv["currency"],
        method=method,
        gateway=gateway.name,
        gateway_txn_id=intent.get("gateway_txn_id"),
        status="pending",
    )

    write_audit(
        module="payment",
        action="initiated",
        entity_type="payment",
        entity_id=payment["_id"],
        after_state={
            "payment_reference": payment["payment_reference"],
            "amount_minor": amount_minor,
            "method": method,
            "invoice_number": inv["invoice_number"],
        },
        actor_id=ObjectId(actor_id),
    )

    return {
        "payment": payment,
        "gateway_intent": intent,
    }


# ==================================================================
# Gateway callback
# # ==================================================================
def handle_gateway_callback(
    *,
    payment_reference: str,
    status: str,
    gateway_txn_id: str | None = None,
    failure_reason: str | None = None,
) -> dict:
    """
    Called by gateway webhook (or payment status poller).
    Finalizes or fails the payment accordingly. Idempotent.
    """
    from models.payment import find_by_reference

    payment = find_by_reference(payment_reference)
    if not payment:
        raise NotFoundError("Payment not found.")

    if payment["status"] == "success":
        return payment  # idempotent — already finalized

    if status == "success":
        if gateway_txn_id:
            mark_success(payment_id=payment["_id"], gateway_txn_id=gateway_txn_id)
        else:
            mark_success(payment_id=payment["_id"])
        return _finalize_successful_payment(payment["_id"], actor_id=None)
    else:
        mark_failed(payment_id=payment["_id"], reason=failure_reason or "gateway_failure")
        return find_payment(payment["_id"])

def _finalize_successful_payment(payment_id, actor_id) -> dict:
    """
    Apply a successful payment to the invoice (FR-44).
    Atomic: only the first finalization wins if called twice.
    """
    payment = find_payment(payment_id)
    if not payment:
        raise NotFoundError("Payment not found.")
    if payment["status"] != "success":
        raise BusinessRuleError(f"Payment is not successful (status={payment['status']}).")

    updated_invoice = record_payment_on_invoice(
        invoice_id=payment["invoice_id"],
        amount_minor=payment["amount_minor"],
    )

    write_audit(
        module="payment",
        action="completed",
        entity_type="payment",
        entity_id=payment["_id"],
        after_state={
            "payment_reference": payment["payment_reference"],
            "invoice_status": updated_invoice["status"] if updated_invoice else "unknown",
            "invoice_immutable": bool(updated_invoice and updated_invoice.get("is_immutable")),
        },
        actor_id=ObjectId(actor_id) if actor_id else None,
    )

    # Credit lawyer's wallet on successful paid invoice (FR-51)
    try:
        if updated_invoice and updated_invoice.get("reference_type") == "service":
            _fund_service_invoice_escrow(updated_invoice, payment)
        else:
            _credit_lawyer_wallet_on_paid_invoice(updated_invoice, payment)
    except Exception as e:
        log.exception("Failed to credit lawyer wallet: %s", e)

    return {"payment": payment, "invoice": updated_invoice}


def _credit_lawyer_wallet_on_paid_invoice(invoice: dict, payment: dict) -> None:
    """
    Credit the lawyer (invoice issuer) wallet once the invoice is fully paid (FR-51).
    Only fires when invoice status flips to `paid`.
    """
    if not invoice or invoice.get("status") != "paid":
        return
    # Service retainers are credited only by the explicit escrow release path.
    if invoice.get("reference_type") == "service":
        return
    from services.wallet_service import credit_lawyer_earnings

    credit_lawyer_earnings(
        lawyer_id=str(invoice["issuer_id"]),
        amount_minor=int(invoice["total_minor"]),
        invoice_id=str(invoice["_id"]),
        description=f"Earnings for invoice {invoice['invoice_number']}",
    )


def _fund_service_invoice_escrow(invoice: dict, payment: dict) -> None:
    """Lock a fully paid service invoice until customer confirmation or ruling."""
    if not invoice or invoice.get("status") != "paid":
        return
    from core.collections import Collections
    from core.database import get_collection
    from datetime import datetime, timezone

    requests = get_collection(Collections.SERVICE_REQUESTS)
    request_doc = requests.find_one({"invoice_id": invoice["_id"]})
    if not request_doc:
        log.error("Paid service invoice %s is not linked to a service request", invoice.get("_id"))
        return

    try:
        amount_minor = int(invoice.get("total_minor") or 0)
    except (TypeError, ValueError):
        amount_minor = 0
    lawyer_id = request_doc.get("lawyer_id") or invoice.get("issuer_id")
    now = datetime.now(timezone.utc)
    claim = requests.update_one(
        {"_id": request_doc["_id"], "payment_status": {"$ne": "paid"}},
        {"$set": {"payment_status": "paid", "paid_at": now,
                  "escrow_status": "funding_pending", "escrow_held_at": now, "updated_at": now}},
    )
    if claim.modified_count != 1:
        return

    try:
        if amount_minor <= 0 or not lawyer_id:
            raise BusinessRuleError("Service invoice amount or advocate account is missing.")
        try:
            lawyer = find_by_id(str(lawyer_id)) or {}
            commission_rate = float(lawyer.get("commission_rate", 0.85))
        except (TypeError, ValueError):
            commission_rate = 0.85
        lawyer_share_minor = int(round(amount_minor * min(1.0, max(0.0, commission_rate))))
        if lawyer_share_minor <= 0:
            raise BusinessRuleError("Configured advocate share must be positive.")
        from services.wallet_service import lock_escrow_funds
        lock_escrow_funds(
            lawyer_id=str(lawyer_id), amount_minor=lawyer_share_minor,
            service_request_id=request_doc["_id"],
            funded_by=payment.get("payer_id") or request_doc.get("customer_id"),
            description=f"Paid service invoice {invoice.get('invoice_number')} held pending completion",
        )
        requests.update_one(
            {"_id": request_doc["_id"], "escrow_status": "funding_pending"},
            {"$set": {"escrow_status": "held", "escrow_amount_minor": amount_minor,
                      "escrow_lawyer_locked_minor": lawyer_share_minor, "updated_at": now}},
        )
    except Exception:
        requests.update_one(
            {"_id": request_doc["_id"], "escrow_status": "funding_pending"},
            {"$set": {"escrow_status": "funding_error", "updated_at": now}},
        )
        raise


# ==================================================================
# Read
# ==================================================================
def get_payment(*, payment_id: str, actor_id: str, roles: list[str]) -> dict:
    p = find_payment(payment_id)
    if not p:
        raise NotFoundError("Payment not found.")
    if "admin" not in roles and str(p["payer_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    return p


def list_my_payments(*, actor_id: str, roles: list[str]) -> list[dict]:
    return list_payments(payer_id=actor_id)


def list_invoice_payments(*, invoice_id: str, actor_id: str, roles: list[str]) -> list[dict]:
    inv = find_invoice(invoice_id)
    if not inv:
        raise NotFoundError("Invoice not found.")
    if "admin" not in roles and str(inv["payer_id"]) != str(actor_id) and str(inv["issuer_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    return _list_inv_payments(invoice_id)
