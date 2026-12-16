"""Invoice routes — SRS §3.5."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.invoice_schema import InvoiceCreateSchema, InvoiceVoidSchema
from services import invoice_service

bp = Blueprint("invoices", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


@bp.post("")
@require_permission("invoice.create")
def create_invoice():
    data = InvoiceCreateSchema().load(_json())
    inv = invoice_service.create_one_time_invoice(
        issuer_id=data["issuer_id"],
        payer_id=data["payer_id"],
        reference_type=data["reference_type"],
        reference_id=data["reference_id"],
        line_items=data["line_items"],
        currency=data["currency"],
        tax_minor=data["tax_minor"],
        discount_minor=data["discount_minor"],
        case_id=data.get("case_id"),
        due_at=data.get("due_at"),
        actor_id=g.current_user["id"],
    )
    return created(inv, message="Invoice created.")


@bp.get("")
@require_permission("invoice.read")
def list_invoices():
    return success(invoice_service.list_my_invoices(
        actor_id=g.current_user["id"],
        roles=_roles(),
        status=request.args.get("status"),
    ))


@bp.get("/<invoice_id>")
@require_permission("invoice.read")
def get_invoice(invoice_id):
    return success(invoice_service.get_invoice(
        invoice_id=invoice_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
    ))


@bp.post("/<invoice_id>/void")
@require_permission("invoice.void")
def void_invoice(invoice_id):
    data = InvoiceVoidSchema().load(_json())
    return success(invoice_service.void_unpaid_invoice(
        invoice_id=invoice_id,
        reason=data["reason"],
        actor_id=g.current_user["id"],
        roles=_roles(),
    ))


@bp.post("/<invoice_id>/refund")
@require_permission("invoice.refund")
def refund_invoice(invoice_id):
    data = _json()
    reason = data.get("reason", "")
    if not reason or len(reason.strip()) < 3:
        raise ValidationError("Reason must be at least 3 characters.")
    return success(invoice_service.mark_refunded(
        invoice_id=invoice_id,
        reason=reason,
        actor_id=g.current_user["id"],
        roles=_roles(),
    ), message="Invoice refunded.")


@bp.post("/<invoice_id>/pay-wallet")
@require_authentication
def pay_invoice_wallet(invoice_id):
    body = request.get_json(silent=True) or {}
    amount_minor = body.get("amount_minor")
    if amount_minor is not None:
        amount_minor = int(amount_minor)
    return success(invoice_service.pay_invoice_with_wallet(
        invoice_id=invoice_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
        amount_minor=amount_minor,
    ))