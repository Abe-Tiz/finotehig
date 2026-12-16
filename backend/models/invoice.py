"""
Invoice model — SRS §3.5 (FR-35 → FR-47).
One-time only. Becomes immutable once fully paid (FR-37, FR-47, FR-88, NFR-20).
"""

from __future__ import annotations

from datetime import datetime

from bson import ObjectId
from pymongo import ReturnDocument

from core.collections import Collections
from core.database import get_collection
from core.id_generator import generate_invoice_number
from models.base import new_object_id, utcnow

INVOICE_STATUSES = ("draft", "issued", "partially_paid", "paid", "void", "refunded")
REFERENCE_TYPES = ("consultation", "appointment", "service", "event")


def invoices_col():
    return get_collection(Collections.INVOICES)


# ==================================================================
# Create
# ==================================================================
def create_invoice(
    *,
    issuer_id,
    payer_id,
    reference_type: str,
    reference_id,
    line_items: list[dict],
    currency: str = "ETB",
    tax_minor: int = 0,
    discount_minor: int = 0,
    case_id=None,
    pilot_mode: bool = False,
    due_at: datetime | None = None,
) -> dict:
    if reference_type not in REFERENCE_TYPES:
        raise ValueError(f"Invalid reference_type: {reference_type}")
    if not line_items:
        raise ValueError("line_items cannot be empty.")

    subtotal = sum(int(li["total_minor"]) for li in line_items)
    if subtotal < 0:
        raise ValueError("subtotal cannot be negative.")

    total = subtotal + tax_minor - discount_minor
    if total < 0:
        raise ValueError("total cannot be negative.")

    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "invoice_number": generate_invoice_number(),
        "issuer_id": ObjectId(str(issuer_id)),
        "payer_id": ObjectId(str(payer_id)),
        "reference_type": reference_type,
        "reference_id": ObjectId(str(reference_id)),
        "case_id": ObjectId(str(case_id)) if case_id else None,
        "line_items": line_items,
        "subtotal_minor": subtotal,
        "tax_minor": tax_minor,
        "discount_minor": discount_minor,
        "total_minor": total,
        "amount_paid_minor": 0,
        "currency": currency,
        "status": "issued",
        "is_immutable": False,
        "pilot_mode": pilot_mode,
        "issued_at": now,
        "due_at": due_at,
        "paid_at": None,
        "created_at": now,
        "updated_at": now,
    }
    invoices_col().insert_one(doc)
    return doc


# ==================================================================
# Read
# ==================================================================
def find_invoice(invoice_id) -> dict | None:
    return invoices_col().find_one({"_id": ObjectId(str(invoice_id))})


def find_invoice_by_number(number: str) -> dict | None:
    return invoices_col().find_one({"invoice_number": number})


def find_by_reference(*, reference_type: str, reference_id) -> dict | None:
    return invoices_col().find_one({
        "reference_type": reference_type,
        "reference_id": ObjectId(str(reference_id)),
    })


def list_invoices(
    *,
    issuer_id=None,
    payer_id=None,
    status=None,
    reference_type=None,
    from_dt=None,
    to_dt=None,
    limit: int = 100,
) -> list[dict]:
    q: dict = {}
    if issuer_id:
        q["issuer_id"] = ObjectId(str(issuer_id))
    if payer_id:
        q["payer_id"] = ObjectId(str(payer_id))
    if status:
        q["status"] = status
    if reference_type:
        q["reference_type"] = reference_type
    if from_dt or to_dt:
        rng: dict = {}
        if from_dt:
            rng["$gte"] = from_dt
        if to_dt:
            rng["$lte"] = to_dt
        q["created_at"] = rng
    return list(invoices_col().find(q).sort("created_at", -1).limit(limit))


# ==================================================================
# State transitions
# ==================================================================
def record_payment_on_invoice(*, invoice_id, amount_minor: int) -> dict:
    """
    Atomically increment amount_paid_minor. If fully paid, set status=paid,
    is_immutable=True, paid_at=now (FR-37, FR-47, NFR-20).
    """
    now = utcnow()
    # Fetch current to compute new status safely
    current = find_invoice(invoice_id)
    if not current:
        return None
    if current.get("is_immutable"):
        raise PermissionError("Invoice is immutable — cannot modify.")

    new_amount = int(current.get("amount_paid_minor", 0)) + int(amount_minor)
    total = int(current["total_minor"])

    if new_amount < 0:
        raise ValueError("Cannot reduce paid amount below zero.")
    if new_amount > total:
        # Overpay not allowed — reject or cap
        raise ValueError(
            f"Overpayment rejected: paying {new_amount} > total {total}."
        )

    update: dict = {
        "amount_paid_minor": new_amount,
        "updated_at": now,
    }
    if new_amount == total:
        update.update({
            "status": "paid",
            "is_immutable": True,
            "paid_at": now,
        })
    elif new_amount > 0:
        update["status"] = "partially_paid"

    # Atomic — only update if not immutable
    result = invoices_col().find_one_and_update(
        {"_id": ObjectId(str(invoice_id)), "is_immutable": False},
        {"$set": update},
        return_document=ReturnDocument.AFTER,
    )
    return result


def void_invoice(invoice_id, *, reason: str | None = None) -> dict | None:
    """Void only if unpaid. Paid invoices are immutable."""
    now = utcnow()
    return invoices_col().find_one_and_update(
        {
            "_id": ObjectId(str(invoice_id)),
            "status": {"$in": ["draft", "issued"]},
            "is_immutable": False,
            "amount_paid_minor": 0,
        },
        {"$set": {
            "status": "void",
            "is_immutable": True,
            "updated_at": now,
            "void_reason": reason,
        }},
        return_document=ReturnDocument.AFTER,
    )


def mark_refunded(invoice_id) -> dict | None:
    """Mark as refunded — only from paid state."""
    now = utcnow()
    return invoices_col().find_one_and_update(
        {"_id": ObjectId(str(invoice_id)), "status": "paid"},
        {"$set": {"status": "refunded", "updated_at": now}},
        return_document=ReturnDocument.AFTER,
    )


def list_payments_for_invoice(invoice_id):
    """
    Return all payment records tied to a given invoice.
    """
    return list(
        get_collection(Collections.PAYMENTS).find(
            {"invoice_id": ObjectId(str(invoice_id))}
        ).sort("created_at", -1)
    )    