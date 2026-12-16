"""Refund service — SRS FR-40 (with authorization)."""

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError,
    NotFoundError,
    ValidationError,
)
from core.logger import get_logger
from models.invoice import find_invoice, mark_refunded
from models.payment import find_payment, mark_refunded as mark_payment_refunded
from models.refund import (
    create_refund,
    find_refund,
    list_refunds_for_payment,
    update_refund_status,
)
from services.wallet_service import admin_adjust_wallet

log = get_logger(__name__)


def _payment_amount_minor(p: dict) -> int:
    if p.get("amount_minor") is not None:
        return int(p["amount_minor"])
    return int(round(float(p.get("amount") or 0) * 100))


def _payment_payer_id(p: dict) -> str:
    uid = p.get("payer_id") or p.get("user_id")
    if not uid:
        raise BusinessRuleError("Payment has no payer reference.")
    return str(uid)


def request_refund(
    *,
    payment_id: str,
    amount_minor: int,
    reason: str,
    actor_id: str,
) -> dict:
    p = find_payment(payment_id)
    if not p:
        raise NotFoundError("Payment not found.")
    if p.get("status") != "success":
        raise BusinessRuleError("Only successful payments can be refunded.")
    total_minor = _payment_amount_minor(p)
    if amount_minor <= 0 or amount_minor > total_minor:
        raise ValidationError("Invalid refund amount.")

    # Sum of prior refunds
    prior = sum(
        r["amount_minor"] for r in list_refunds_for_payment(payment_id)
        if r["status"] in ("approved", "processed")
    )
    if prior + amount_minor > total_minor:
        raise BusinessRuleError("Refund total exceeds original payment.")

    refund = create_refund(
        payment_id=payment_id,
        amount_minor=amount_minor,
        reason=reason,
        authorized_by=actor_id,
    )
    write_audit(
        module="refund",
        action="requested",
        entity_type="refund",
        entity_id=refund["_id"],
        after_state={"amount_minor": amount_minor, "payment_id": payment_id},
        actor_id=ObjectId(actor_id),
    )
    return refund


def approve_refund(*, refund_id: str, actor_id: str) -> dict:
    r = find_refund(refund_id)
    if not r:
        raise NotFoundError("Refund not found.")
    if r["status"] != "requested":
        raise BusinessRuleError(f"Cannot approve a {r['status']} refund.")

    p = find_payment(r["payment_id"])
    if not p:
        raise NotFoundError("Payment not found.")

    payer_id = _payment_payer_id(p)
    total_minor = _payment_amount_minor(p)

    # Credit payer's wallet
    admin_adjust_wallet(
        user_id=payer_id,
        amount_minor=int(r["amount_minor"]),
        reason=f"Refund for payment {p.get('payment_reference', str(p['_id']))}: {r['reason']}",
        actor_id=actor_id,
    )

    update_refund_status(refund_id, "processed")

    # If the entire payment is now refunded, mark payment + invoice
    total_refunded = sum(
        x["amount_minor"] for x in list_refunds_for_payment(r["payment_id"])
        if x["status"] in ("approved", "processed")
    )
    if total_refunded >= total_minor:
        mark_payment_refunded(r["payment_id"])
        if p.get("invoice_id"):
            inv = find_invoice(p["invoice_id"])
            if inv and inv.get("status") == "paid":
                mark_refunded(inv["_id"])

    write_audit(
        module="refund",
        action="processed",
        entity_type="refund",
        entity_id=r["_id"],
        before_state={"status": "requested"},
        after_state={"status": "processed"},
        actor_id=ObjectId(actor_id),
    )
    return find_refund(refund_id)


def reject_refund(*, refund_id: str, reason: str, actor_id: str) -> dict:
    r = find_refund(refund_id)
    if not r:
        raise NotFoundError("Refund not found.")
    if r["status"] != "requested":
        raise BusinessRuleError(f"Cannot reject a {r['status']} refund.")
    update_refund_status(refund_id, "rejected")
    write_audit(
        module="refund",
        action="rejected",
        entity_type="refund",
        entity_id=r["_id"],
        after_state={"status": "rejected", "reason": reason},
        actor_id=ObjectId(actor_id),
    )
    return find_refund(refund_id)