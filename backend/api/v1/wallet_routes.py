"""Wallet routes — SRS §3.6."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import success
from schemas.wallet_schema import (
    TopupSchema,
    TransferSchema,
    WalletAdjustSchema,
    WalletFreezeSchema,
)
from services import wallet_service

bp = Blueprint("wallets", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


@bp.get("/me")
@require_authentication
def my_wallet():
    return success(wallet_service.get_wallet(
        user_id=g.current_user["id"],
        actor_id=g.current_user["id"],
        roles=_roles(),
    ))


@bp.get("/me/transactions")
@require_authentication
def my_transactions():
    return success(wallet_service.get_transactions(
        user_id=g.current_user["id"],
        actor_id=g.current_user["id"],
        roles=_roles(),
        limit=int(request.args.get("limit", 200)),
        txn_type=request.args.get("type"),
    ))


@bp.post("/topup")
@require_authentication
def topup():
    data = TopupSchema().load(_json())
    return success(wallet_service.initiate_topup(
        user_id=g.current_user["id"],
        amount_minor=data["amount_minor"],
        method=data["method"],
    ))


@bp.post("/transfer")
@require_authentication
def transfer_wallet():
    body = request.get_json(silent=True)
    if isinstance(body, dict) and body:
        data = TransferSchema().load(body)
        from_user_id = data.get("from_user_id") or g.current_user["id"]
        to_user_id = data["to_user_id"]
        amount_minor = data["amount_minor"]
        reason = data["reason"]
    else:
        from_user_id = request.args.get("from") or g.current_user["id"]
        to_user_id = request.args.get("to")
        amount_minor = int(request.args.get("amount", 0) or 0)
        reason = request.args.get("reason", "")

    actor_id: str = g.current_user["id"]
    if "admin" not in _roles() and str(from_user_id) != str(actor_id):
        from core.exceptions import PermissionDeniedError
        raise PermissionDeniedError("You can only transfer funds from your own wallet.")

    data = wallet_service.transfer_between_wallets(
        from_user_id=from_user_id,
        to_user_id=to_user_id,
        amount_minor=amount_minor,
        reason=reason,
        actor_id=actor_id,
    )
    return success(data, message="Wallet transfer completed.")


# ---------- Admin ----------
@bp.get("/admin/list")
@require_permission("wallet.read")
def admin_list_wallets():
    return success(wallet_service.list_all_wallets(
        page=int(request.args.get("page", 1)),
        page_size=int(request.args.get("page_size", 20)),
        status=request.args.get("status") or None,
        user_type=request.args.get("user_type") or None,
        search=request.args.get("q") or request.args.get("search") or None,
    ))


@bp.post("/admin/reconcile-all")
@require_permission("wallet.adjust")
def admin_reconcile_all():
    from core.audit import write_audit
    from bson import ObjectId
    from services.reconciliation_service import reconcile_all_wallets

    body = request.get_json(silent=True) or {}
    auto_correct = bool(body.get("auto_correct", False))
    res = reconcile_all_wallets(auto_correct=auto_correct)
    write_audit(
        module="wallet",
        action="reconcile_all",
        entity_type="wallet",
        after_state=res,
        actor_id=ObjectId(g.current_user["id"]),
    )
    return success(res, message="Platform wallet reconciliation completed.")


@bp.post("/admin/<wallet_id>/reconcile")
@require_permission("wallet.adjust")
def admin_reconcile_wallet(wallet_id):
    from core.audit import write_audit
    from bson import ObjectId
    from services.reconciliation_service import reconcile_wallet

    body = request.get_json(silent=True) or {}
    auto_correct = bool(body.get("auto_correct", False))
    res = reconcile_wallet(wallet_id, auto_correct=auto_correct)
    write_audit(
        module="wallet",
        action="reconciled",
        entity_type="wallet",
        entity_id=ObjectId(wallet_id) if ObjectId.is_valid(wallet_id) else None,
        after_state=res,
        actor_id=ObjectId(g.current_user["id"]),
    )
    return success(res, message="Wallet reconciled.")


@bp.get("/<user_id>/transactions")
@require_permission("wallet.read")
def admin_get_user_transactions(user_id):
    return success(wallet_service.get_transactions(
        user_id=user_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
        limit=int(request.args.get("limit", 200)),
        txn_type=request.args.get("type"),
    ))


@bp.get("/<user_id>")
@require_permission("wallet.read")
def admin_get_wallet(user_id):
    return success(wallet_service.get_wallet(
        user_id=user_id, actor_id=g.current_user["id"], roles=_roles()
    ))


@bp.post("/admin/adjust")
@require_permission("wallet.adjust")
def admin_adjust():
    data = WalletAdjustSchema().load(_json())
    return success(wallet_service.admin_adjust_wallet(
        user_id=data["user_id"],
        amount_minor=data["amount_minor"],
        reason=data["reason"],
        actor_id=g.current_user["id"],
    ))


@bp.post("/admin/freeze")
@require_permission("wallet.freeze")
def admin_freeze():
    data = WalletFreezeSchema().load(_json())
    return success(wallet_service.admin_freeze_wallet(
        user_id=data["user_id"],
        reason=data["reason"],
        actor_id=g.current_user["id"],
    ))


@bp.post("/admin/unfreeze")
@require_permission("wallet.freeze")
def admin_unfreeze():
    data = WalletFreezeSchema().load(_json())
    return success(wallet_service.admin_unfreeze_wallet(
        user_id=data["user_id"], actor_id=g.current_user["id"]
    ))