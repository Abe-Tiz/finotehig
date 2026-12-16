"""Withdrawal routes — SRS FR-52, FR-58."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.wallet_schema import WithdrawalSchema
from services import withdrawal_service

bp = Blueprint("withdrawals", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


@bp.post("")
@require_authentication
def request_withdrawal():
    raw = _json()
    if isinstance(raw.get("destination_details"), str):
        val = raw["destination_details"].strip()
        raw["destination_details"] = {"account": val} if val else {}
    data = WithdrawalSchema().load(raw)
    wr = withdrawal_service.request_withdrawal(
        lawyer_id=g.current_user["id"],
        amount_minor=data["amount_minor"],
        destination_type=data["destination_type"],
        destination_details=data["destination_details"],
    )
    return created(wr, message="Withdrawal requested.")


@bp.get("")
@require_authentication
def list_withdrawals():
    return success(withdrawal_service.list_my_withdrawals(
        actor_id=g.current_user["id"], roles=_roles()
    ))


@bp.get("/<withdrawal_id>")
@require_authentication
def get_withdrawal(withdrawal_id):
    return success(withdrawal_service.get_withdrawal(
        withdrawal_id=withdrawal_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
    ))


@bp.post("/<withdrawal_id>/approve")
@require_permission("withdrawal.approve")
def approve(withdrawal_id):
    return success(withdrawal_service.approve_withdrawal(
        withdrawal_id=withdrawal_id, actor_id=g.current_user["id"]
    ))


@bp.post("/<withdrawal_id>/reject")
@require_permission("withdrawal.approve")
def reject(withdrawal_id):
    data = _json()
    return success(withdrawal_service.reject_withdrawal(
        withdrawal_id=withdrawal_id,
        reason=data.get("reason", "Not specified"),
        actor_id=g.current_user["id"],
    ))


@bp.post("/<withdrawal_id>/process")
@require_permission("withdrawal.approve")
def process(withdrawal_id):
    return success(withdrawal_service.mark_processed(
        withdrawal_id=withdrawal_id, actor_id=g.current_user["id"]
    ))