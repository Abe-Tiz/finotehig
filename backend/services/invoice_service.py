"""
Invoice service — SRS §3.5 (FR-35 → FR-47).
One-time invoices. Immutable once fully paid.
"""

from __future__ import annotations

from bson import ObjectId

from core.audit import write_audit
from core.collections import Collections
from core.database import get_collection
from core.exceptions import (
    BusinessRuleError,
    ImmutableResourceError,
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from core.feature_flags import SCOPE_GLOBAL, is_payments_enabled
from core.logger import get_logger
from models.invoice import (
    INVOICE_STATUSES,
    create_invoice,
    find_invoice,
    list_invoices,
    void_invoice,
)

log = get_logger(__name__)


# ==================================================================
# Helpers
# ==================================================================
def _enrich_invoice_with_client(inv: dict) -> dict:
    """
     Helper: Fetch client details and serialize ObjectIds
    so the frontend can display `client_name` and `client_email`.
    """
    if not inv:
        return inv

    # 1. Serialize standard ObjectIds
    inv["_id"] = str(inv["_id"])
    if inv.get("issuer_id"): inv["issuer_id"] = str(inv["issuer_id"])
    if inv.get("case_id"): inv["case_id"] = str(inv["case_id"])
    
    payer_id = inv.get("payer_id")
    if payer_id:
        inv["payer_id"] = str(payer_id)
        
        # 2. Fetch the actual client document
        try:
            user = get_collection(Collections.USERS).find_one({"_id": ObjectId(payer_id)})
            if user:
                inv["client_name"] = user.get("full_name") or "Client"
                inv["client_email"] = user.get("email")
            else:
                inv["client_name"] = "Unknown Client"
        except Exception as e:
            log.error(f"Failed to fetch client for invoice {inv['_id']}: {e}")
            inv["client_name"] = "Client"

    return inv


# ==================================================================
# Create
# ==================================================================
def create_one_time_invoice(
    *,
    issuer_id: str,
    payer_id: str,
    reference_type: str,
    reference_id: str,
    line_items: list[dict],
    currency: str | None = None,
    tax_minor: int | None = None,
    discount_minor: int = 0,
    case_id: str | None = None,
    due_at=None,
    actor_id: str,
) -> dict:
    """
    Create one-time invoice. If payments are globally OFF, the invoice is
    still created (audit trail) but tagged `pilot_mode=True` and total=0.
    """
    if not is_payments_enabled(SCOPE_GLOBAL):
        # FR-45, FR-46 — pilot mode: zero-fee record
        for li in line_items:
            li["unit_price_minor"] = 0
            li["total_minor"] = 0
        tax_minor = 0
        discount_minor = 0

    # Validate line items
    normalized = []
    subtotal = 0
    for li in line_items:
        if "description" not in li or "qty" not in li or "unit_price_minor" not in li:
            raise ValidationError("Each line item requires description, qty, unit_price_minor.")
        qty = int(li["qty"])
        unit = int(li["unit_price_minor"])
        if qty <= 0 or unit < 0:
            raise ValidationError("Line item qty must be > 0 and price ≥ 0.")
        line_total = qty * unit
        subtotal += line_total
        normalized.append({
            "description": li["description"],
            "qty": qty,
            "unit_price_minor": unit,
            "total_minor": line_total,
        })

    pilot = not is_payments_enabled(SCOPE_GLOBAL)
    if tax_minor is None:
        from models.setting import get_setting
        tax_rate = get_setting("vat_rate", 0)
        if isinstance(tax_rate, bool) or not isinstance(tax_rate, (int, float)) or not 0 <= tax_rate <= 1:
            raise ValidationError("Configured VAT rate must be between 0 and 1.")
        taxable_minor = max(0, subtotal - int(discount_minor or 0))
        tax_minor = int(taxable_minor * float(tax_rate) + 0.5)
    if currency is None:
        from models.setting import get_setting
        currency = get_setting("currency", "ETB") or "ETB"

    invoice = create_invoice(
        issuer_id=issuer_id,
        payer_id=payer_id,
        reference_type=reference_type,
        reference_id=reference_id,
        line_items=normalized,
        currency=currency,
        tax_minor=tax_minor,
        discount_minor=discount_minor,
        case_id=case_id,
        pilot_mode=pilot,
        due_at=due_at,
    )

    write_audit(
        module="invoice",
        action="created",
        entity_type="invoice",
        entity_id=invoice["_id"],
        after_state={
            "invoice_number": invoice["invoice_number"],
            "total_minor": invoice["total_minor"],
            "pilot_mode": pilot,
        },
        actor_id=ObjectId(actor_id),
    )
    
    #  Enrich before returning
    return _enrich_invoice_with_client(invoice)


# ==================================================================
# Read
# ==================================================================
def get_invoice(*, invoice_id: str, actor_id: str, roles: list[str]) -> dict:
    inv = find_invoice(invoice_id)
    if not inv:
        raise NotFoundError("Invoice not found.")
    if "admin" not in roles and str(inv["payer_id"]) != str(actor_id) and str(inv["issuer_id"]) != str(actor_id):
        raise PermissionDeniedError("You do not have access to this invoice.")
        
    #  Enrich before returning
    return _enrich_invoice_with_client(inv)


def list_my_invoices(*, actor_id: str, roles: list[str], status: str | None = None) -> list[dict]:
    if "lawyer" in roles:
        items = list_invoices(issuer_id=actor_id, status=status)
    else:
        items = list_invoices(payer_id=actor_id, status=status)
        
    #  Enrich all items in the list before returning
    return [_enrich_invoice_with_client(inv) for inv in items]


# ==================================================================
# Void (only unpaid)
# ==================================================================
def void_unpaid_invoice(*, invoice_id: str, reason: str, actor_id: str, roles: list[str]) -> dict:
    inv = find_invoice(invoice_id)
    if not inv:
        raise NotFoundError("Invoice not found.")
    if inv.get("is_immutable"):
        raise ImmutableResourceError("Paid invoices cannot be voided (FR-47).")
    if inv.get("amount_paid_minor", 0) > 0:
        raise BusinessRuleError("Cannot void an invoice that has partial payments.")

    updated = void_invoice(invoice_id, reason=reason)
    write_audit(
        module="invoice",
        action="voided",
        entity_type="invoice",
        entity_id=inv["_id"],
        before_state={"status": inv["status"]},
        after_state={"status": "void", "reason": reason},
        actor_id=ObjectId(actor_id),
    )
    
    #  Enrich before returning
    return _enrich_invoice_with_client(updated)


# ==================================================================
# Pay with Wallet (supports full & partial one-time payment — FR-43, FR-50)
# ==================================================================
def pay_invoice_with_wallet(
    *,
    invoice_id: str,
    actor_id: str,
    roles: list[str],
    amount_minor: int | None = None,
) -> dict:
    import uuid
    from models.base import utcnow
    from services import wallet_service

    inv = find_invoice(invoice_id)
    if not inv:
        raise NotFoundError("Invoice not found.")
    if "admin" not in roles and str(inv["payer_id"]) != str(actor_id):
        raise PermissionDeniedError("Only the billed client can pay this invoice.")
    if inv.get("status") == "paid" or inv.get("is_immutable"):
        raise BusinessRuleError("Invoice is already paid.")
    if inv.get("status") == "void":
        raise BusinessRuleError("Cannot pay a voided invoice.")

    total_minor = int(inv.get("total_minor", 0))
    paid_minor = int(inv.get("amount_paid_minor", 0))
    remaining_minor = max(total_minor - paid_minor, 0)

    pay_minor = remaining_minor if amount_minor is None else int(amount_minor)
    if pay_minor <= 0 and remaining_minor > 0:
        raise ValidationError("Payment amount must be positive.")
    if pay_minor > remaining_minor:
        raise ValidationError("Payment amount exceeds remaining invoice balance.")

    now = utcnow()
    inv_label = inv.get("invoice_number") or str(inv["_id"])

    if pay_minor > 0:
        wallet_service.debit_for_payment(
            user_id=str(inv["payer_id"]),
            amount_minor=pay_minor,
            payment_id=inv["_id"],
            description=f"Payment for invoice {inv_label}",
            actor_id=actor_id,
        )
        # Credit lawyer net earnings (90% after 10% platform fee)
        lawyer_net_minor = int(round(pay_minor * 0.90))
        if inv.get("issuer_id") and lawyer_net_minor > 0:
            wallet_service.credit_lawyer_earnings(
                lawyer_id=str(inv["issuer_id"]),
                amount_minor=lawyer_net_minor,
                invoice_id=inv["_id"],
                description=f"Invoice {inv_label} settled via wallet",
            )

        # Record payment receipt in Collections.PAYMENTS (FR-39, FR-41)
        pay_ref = f"WLT-{inv_label}-{uuid.uuid4().hex[:6].upper()}"
        get_collection(Collections.PAYMENTS).insert_one({
            "payment_reference": pay_ref,
            "invoice_id": inv["_id"],
            "user_id": str(inv["payer_id"]),
            "payer_id": inv["payer_id"],
            "lawyer_id": str(inv["issuer_id"]) if inv.get("issuer_id") else None,
            "amount": round(pay_minor / 100.0, 2),
            "amount_minor": pay_minor,
            "currency": inv.get("currency", "ETB"),
            "method": "wallet",
            "gateway": "wallet",
            "status": "success",
            "paid_at": now,
            "created_at": now,
            "updated_at": now,
            "metadata": {"invoice_number": inv_label, "partial": pay_minor < remaining_minor},
        })

    new_paid = paid_minor + pay_minor
    is_full = new_paid >= total_minor
    new_status = "paid" if is_full else "partially_paid"

    get_collection(Collections.INVOICES).update_one(
        {"_id": inv["_id"]},
        {
            "$set": {
                "status": new_status,
                "amount_paid_minor": new_paid,
                "is_immutable": is_full,
                "payment_method": "wallet",
                "paid_at": now if is_full else inv.get("paid_at"),
                "updated_at": now,
            }
        },
    )
    updated = find_invoice(invoice_id)

    write_audit(
        module="invoice",
        action="paid_wallet" if is_full else "partial_paid_wallet",
        entity_type="invoice",
        entity_id=inv["_id"],
        before_state={"status": inv.get("status"), "amount_paid_minor": paid_minor},
        after_state={"status": new_status, "amount_paid_minor": new_paid, "paid_this_tx": pay_minor},
        actor_id=ObjectId(actor_id),
    )

    return _enrich_invoice_with_client(updated)
