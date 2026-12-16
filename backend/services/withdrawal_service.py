"""
Withdrawal service — SRS §3.6 (FR-52, FR-58).
"""

from __future__ import annotations

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError,
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from core.logger import get_logger
from models.wallet import find_wallet_by_user
from models.withdrawal_request import (
    create_withdrawal,
    find_withdrawal,
    list_withdrawals,
    update_status,
)
from services.wallet_service import debit_for_withdrawal

log = get_logger(__name__)


def request_withdrawal(
    *,
    lawyer_id: str,
    amount_minor: int,
    destination_type: str,
    destination_details: dict,
) -> dict:
    if amount_minor <= 0:
        raise ValidationError("amount_minor must be positive.")
    if destination_type not in ("bank", "mobile_money"):
        raise ValidationError("destination_type must be bank or mobile_money.")
    if not destination_details:
        raise ValidationError("destination_details required.")

    w = find_wallet_by_user(lawyer_id)
    if not w:
        raise NotFoundError("Wallet not found.")
    if w["status"] != "active":
        raise BusinessRuleError(f"Wallet is {w['status']}.")

    # Optional: enforce min withdrawal threshold from settings
    from models.setting import get_setting
    min_threshold = get_setting("withdrawal_min_minor", 10000)  # 100 ETB default
    if amount_minor < int(min_threshold):
        raise BusinessRuleError(
            f"Minimum withdrawal is {min_threshold} minor units."
        )

    if int(w["balance_minor"]) < int(amount_minor):
        raise BusinessRuleError("Insufficient balance.")

    pending_reqs = list_withdrawals(lawyer_id=lawyer_id, status="requested")
    pending_total = sum(int(r.get("amount_minor", 0)) for r in pending_reqs)
    available_minor = int(w["balance_minor"]) - pending_total
    if available_minor < int(amount_minor):
        raise BusinessRuleError(
            f"Insufficient available balance ({available_minor} minor units available after pending withdrawals)."
        )

    wr = create_withdrawal(
        lawyer_id=lawyer_id,
        wallet_id=w["_id"],
        amount_minor=amount_minor,
        destination_type=destination_type,
        destination_details=destination_details,
        currency=w["currency"],
    )
    write_audit(
        module="withdrawal",
        action="requested",
        entity_type="withdrawal_request",
        entity_id=wr["_id"],
        after_state={"amount_minor": amount_minor, "destination_type": destination_type},
        actor_id=ObjectId(lawyer_id),
    )
    return wr


def approve_withdrawal(*, withdrawal_id: str, actor_id: str) -> dict:
    wr = find_withdrawal(withdrawal_id)
    if not wr:
        raise NotFoundError("Withdrawal request not found.")
    if wr["status"] != "requested":
        raise BusinessRuleError(f"Cannot approve a {wr['status']} request.")

    # Debit wallet at approval
    debit_for_withdrawal(
        lawyer_id=str(wr["lawyer_id"]),
        amount_minor=int(wr["amount_minor"]),
        withdrawal_id=wr["_id"],
    )
    updated = update_status(withdrawal_id, status="approved", reviewed_by=actor_id)

    write_audit(
        module="withdrawal",
        action="approved",
        entity_type="withdrawal_request",
        entity_id=wr["_id"],
        before_state={"status": "requested"},
        after_state={"status": "approved"},
        actor_id=ObjectId(actor_id),
    )
    return updated


def reject_withdrawal(*, withdrawal_id: str, reason: str, actor_id: str) -> dict:
    wr = find_withdrawal(withdrawal_id)
    if not wr:
        raise NotFoundError("Withdrawal request not found.")
    if wr["status"] != "requested":
        raise BusinessRuleError(f"Cannot reject a {wr['status']} request.")
    if not reason or len(reason.strip()) < 3:
        raise ValidationError("Rejection reason required.")

    updated = update_status(
        withdrawal_id, status="rejected",
        reviewed_by=actor_id, rejection_reason=reason,
    )
    write_audit(
        module="withdrawal",
        action="rejected",
        entity_type="withdrawal_request",
        entity_id=wr["_id"],
        before_state={"status": "requested"},
        after_state={"status": "rejected", "reason": reason},
        actor_id=ObjectId(actor_id),
    )
    return updated


def mark_processed(*, withdrawal_id: str, actor_id: str) -> dict:
    wr = find_withdrawal(withdrawal_id)
    if not wr:
        raise NotFoundError("Withdrawal request not found.")
    if wr["status"] != "approved":
        raise BusinessRuleError("Only approved requests can be marked processed.")
    updated = update_status(withdrawal_id, status="processed", reviewed_by=actor_id)
    write_audit(
        module="withdrawal",
        action="processed",
        entity_type="withdrawal_request",
        entity_id=wr["_id"],
        before_state={"status": "approved"},
        after_state={"status": "processed"},
        actor_id=ObjectId(actor_id),
    )
    return updated


def get_withdrawal(*, withdrawal_id: str, actor_id: str, roles: list[str]) -> dict:
    wr = find_withdrawal(withdrawal_id)
    if not wr:
        raise NotFoundError("Withdrawal request not found.")
    if "admin" not in roles and str(wr["lawyer_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    return wr


def list_my_withdrawals(*, actor_id: str, roles: list[str]) -> list[dict]:
    if "admin" in roles:
        return list_withdrawals()
    return list_withdrawals(lawyer_id=actor_id)