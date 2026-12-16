"""
Wallet service — SRS §3.6 (FR-48 → FR-59).
Every balance change is written to the immutable ledger (FR-56, NFR-15).
Cached `wallets.balance_minor` is updated transactionally after each write.
"""

from __future__ import annotations

import re
from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError,
    NotFoundError,
    PaymentsDisabledError,
    PermissionDeniedError,
    ValidationError,
)
from core.feature_flags import SCOPE_GLOBAL, is_payments_enabled, is_wallet_enabled
from core.logger import get_logger
from models.user import find_by_id
from models.wallet import (
    create_wallet_for_user,
    find_wallet,
    find_wallet_by_user,
    set_balance,
    set_status,
    atomic_lock_escrow,
    atomic_release_escrow,
    atomic_refund_escrow,
    mark_reconciled,
)
from models.wallet_transaction import append_transaction, list_for_wallet

log = get_logger(__name__)


# ==================================================================
# Create / Read
# ==================================================================
def _resolve_target_user_id(identifier: str) -> str:
    """Resolve either an ObjectId string or a user email to a canonical user_id string."""
    ident = str(identifier or "").strip()
    if not ident:
        raise ValidationError("User identifier is required.")
    if ObjectId.is_valid(ident):
        return ident
    from core.collections import Collections
    from core.database import get_collection
    u = get_collection(Collections.USERS).find_one(
        {"email": {"$regex": f"^{re.escape(ident)}$", "$options": "i"}, "deleted_at": None},
        {"_id": 1},
    )
    if not u:
        raise NotFoundError(f"User '{ident}' not found.")
    return str(u["_id"])


def ensure_wallet(user_id: str) -> dict:
    """Idempotent wallet creation (FR-48)."""
    uid = _resolve_target_user_id(user_id)
    w = find_wallet_by_user(uid)
    if w:
        return w
    return create_wallet_for_user(user_id=uid)


def _kyc_limits_for_user(user: dict | None) -> dict:
    """Return KYC tier and transaction limits in minor units (SRS FR-55)."""
    kyc_status = str((user or {}).get("kyc_status") or "unverified").lower()
    user_type = str((user or {}).get("user_type") or "customer").lower()
    if user_type == "admin":
        return {
            "kyc_status": kyc_status,
            "kyc_tier": "tier_admin",
            "single_tx_limit_minor": 50_000_000,
            "daily_limit_minor": 200_000_000,
        }
    if kyc_status == "approved" or (user or {}).get("is_verified"):
        return {
            "kyc_status": kyc_status,
            "kyc_tier": "tier_2_verified",
            "single_tx_limit_minor": 10_000_000,   # 100,000 ETB
            "daily_limit_minor": 25_000_000,       # 250,000 ETB
        }
    if kyc_status == "pending":
        return {
            "kyc_status": kyc_status,
            "kyc_tier": "tier_1_pending",
            "single_tx_limit_minor": 1_000_000,    # 10,000 ETB
            "daily_limit_minor": 2_500_000,        # 25,000 ETB
        }
    return {
        "kyc_status": kyc_status,
        "kyc_tier": "tier_0_basic",
        "single_tx_limit_minor": 500_000,          # 5,000 ETB
        "daily_limit_minor": 1_000_000,            # 10,000 ETB
    }


def get_wallet(*, user_id: str, actor_id: str, roles: list[str]) -> dict:
    resolved_uid = _resolve_target_user_id(user_id)
    if "admin" not in roles and str(resolved_uid) != str(actor_id):
        raise PermissionDeniedError("You can only view your own wallet.")

    # Verify user exists when an admin looks up another user
    if "admin" in roles and str(resolved_uid) != str(actor_id):
        if not find_by_id(resolved_uid):
            raise NotFoundError("Target user not found.")

    # Idempotent auto-creation so users always have a valid wallet object
    w = ensure_wallet(resolved_uid)
    w["_id"] = str(w["_id"])
    w["user_id"] = str(w["user_id"])

    target_user = find_by_id(resolved_uid)
    if target_user:
        w["user_name"] = target_user.get("full_name")
        w["user_email"] = target_user.get("email")
        w["user_type"] = target_user.get("user_type")

    limits = _kyc_limits_for_user(target_user)
    w.update(limits)
    w["payments_enabled"] = is_payments_enabled(SCOPE_GLOBAL)
    w["wallet_enabled"] = is_wallet_enabled()
    w["wallet_operations_enabled"] = w["payments_enabled"] and w["wallet_enabled"]

    # Compute live escrow custody & active escrow items from service_requests
    from core.collections import Collections
    from core.database import get_collection

    sr_col = get_collection(Collections.SERVICE_REQUESTS)
    so_col = get_collection(Collections.SERVICE_OFFERINGS)
    users_col = get_collection(Collections.USERS)

    is_admin = "admin" in roles and str(resolved_uid) == str(actor_id)
    is_lawyer = "lawyer" in roles or (target_user and target_user.get("user_type") == "lawyer")

    if is_admin:
        q = {"payment_status": "paid"}
    elif is_lawyer:
        q = {"lawyer_id": ObjectId(str(resolved_uid)), "payment_status": "paid"}
    else:
        q = {"customer_id": ObjectId(str(resolved_uid)), "payment_status": "paid"}

    paid_reqs = list(sr_col.find(q).sort("created_at", -1).limit(50))

    # Batch fetch offering prices & user names
    so_ids = list({r["service_offering_id"] for r in paid_reqs if r.get("service_offering_id")})
    u_ids = list({r["customer_id"] for r in paid_reqs if r.get("customer_id")} | {r["lawyer_id"] for r in paid_reqs if r.get("lawyer_id")})

    so_map = {str(o["_id"]): o for o in so_col.find({"_id": {"$in": so_ids}}, {"title": 1, "price_minor": 1})} if so_ids else {}
    u_map = {str(u["_id"]): u for u in users_col.find(
        {"_id": {"$in": u_ids}}, {"full_name": 1, "commission_rate": 1}
    )} if u_ids else {}

    live_escrow_minor = 0
    live_released_minor = 0
    escrow_items = []

    for r in paid_reqs:
        so = so_map.get(str(r.get("service_offering_id")), {})
        gross_minor = int(r.get("price_minor") or so.get("price_minor") or 0)
        # Show the advocate's configured net share; clients and admins see gross.
        lawyer_info = u_map.get(str(r.get("lawyer_id")), {})
        try:
            commission_rate = float(lawyer_info.get("commission_rate", 0.85))
        except (TypeError, ValueError):
            commission_rate = 0.85
        commission_rate = min(1.0, max(0.0, commission_rate))
        effective_minor = (
            int(r.get("escrow_lawyer_locked_minor") or round(gross_minor * commission_rate))
            if is_lawyer and not is_admin else gross_minor
        )
        e_status = str(r.get("escrow_status", "funding_error")).lower()
        s_status = str(r.get("status", "requested")).lower()
        if s_status == "completed" and e_status not in ("partially_released", "refunded"):
            e_status = "released"

        if e_status in ("held", "awaiting_review", "in_escrow", "disputed", "release_processing", "arbitration_processing"):
            live_escrow_minor += effective_minor
        elif e_status == "released":
            live_released_minor += effective_minor
        elif e_status == "partially_released" and is_lawyer and not is_admin:
            live_released_minor += int(r.get("escrow_lawyer_payout_minor") or 0)

        escrow_items.append({
            "id": str(r["_id"]),
            "offering_title": so.get("title", "Legal Service Engagement"),
            "customer_name": u_map.get(str(r.get("customer_id")), {}).get("full_name", "Client"),
            "lawyer_name": lawyer_info.get("full_name", "Advocate"),
            "amount_minor": effective_minor,
            "gross_minor": gross_minor,
            "lawyer_payout_minor": int(r.get("escrow_lawyer_payout_minor") or 0),
            "escrow_status": e_status,
            "service_status": s_status,
            "created_at": r.get("created_at").isoformat() if r.get("created_at") else None,
            "inspection_deadline": r.get("inspection_deadline").isoformat() if r.get("inspection_deadline") else None,
        })

    # Reconcile wallet fields for frontend consistency
    w["available_minor"] = int(w.get("balance_minor", 0))
    w["escrow_locked_minor"] = max(int(w.get("escrow_locked_minor", 0)), live_escrow_minor)
    w["pending_withdrawal_minor"] = int(w.get("pending_withdrawal_minor", 0))
    w["lifetime_earnings_minor"] = max(int(w.get("lifetime_earnings_minor", 0)), live_released_minor if (is_lawyer or is_admin) else 0)
    w["escrow_items"] = escrow_items
    return w


def get_transactions(
    *,
    user_id: str,
    actor_id: str,
    roles: list[str],
    limit: int = 200,
    txn_type: str | None = None,
) -> list[dict]:
    w = get_wallet(user_id=user_id, actor_id=actor_id, roles=roles)
    resolved_uid = str(w["user_id"])
    if "admin" in roles and str(resolved_uid) == str(actor_id):
        from core.collections import Collections
        from core.database import get_collection
        q = {"type": txn_type} if txn_type else {}
        txns = list(get_collection(Collections.WALLET_TRANSACTIONS).find(q).sort("created_at", -1).limit(limit))
    else:
        txns = list_for_wallet(wallet_id=w["_id"], limit=limit)
        if txn_type:
            txns = [t for t in txns if t.get("type") == txn_type or t.get("reference_type") == txn_type]
    for t in txns:
        for k in ("_id", "wallet_id", "user_id", "reference_id", "performed_by"):
            if t.get(k) is not None:
                t[k] = str(t[k])
    return txns


def list_all_wallets(
    *,
    page: int = 1,
    page_size: int = 20,
    status: str | None = None,
    user_type: str | None = None,
    search: str | None = None,
) -> dict:
    """Admin directory of all platform wallets + custody summary (SRS FR-48, FR-58)."""
    from core.collections import Collections
    from core.database import get_collection

    wallets_col = get_collection(Collections.WALLETS)
    users_col = get_collection(Collections.USERS)

    # Aggregate platform summary across all wallets
    summary_pipe = [
        {
            "$group": {
                "_id": None,
                "total_wallets": {"$sum": 1},
                "active_wallets": {"$sum": {"$cond": [{"$eq": ["$status", "active"]}, 1, 0]}},
                "frozen_wallets": {"$sum": {"$cond": [{"$eq": ["$status", "frozen"]}, 1, 0]}},
                "total_available_minor": {"$sum": {"$ifNull": ["$balance_minor", 0]}},
                "total_escrow_locked_minor": {"$sum": {"$ifNull": ["$escrow_locked_minor", 0]}},
                "total_pending_withdrawal_minor": {"$sum": {"$ifNull": ["$pending_withdrawal_minor", 0]}},
                "total_lifetime_earnings_minor": {"$sum": {"$ifNull": ["$lifetime_earnings_minor", 0]}},
            }
        }
    ]
    s_rows = list(wallets_col.aggregate(summary_pipe))
    summary = (
        {k: int(v or 0) for k, v in s_rows[0].items() if k != "_id"}
        if s_rows
        else {
            "total_wallets": 0,
            "active_wallets": 0,
            "frozen_wallets": 0,
            "total_available_minor": 0,
            "total_escrow_locked_minor": 0,
            "total_pending_withdrawal_minor": 0,
            "total_lifetime_earnings_minor": 0,
        }
    )

    q: dict = {}
    if status:
        q["status"] = status

    # Filter by user_type or search via users collection
    if user_type or search:
        uq: dict = {"deleted_at": None}
        if user_type:
            uq["user_type"] = user_type
        if search:
            term = re.escape(search.strip())
            ors = [
                {"full_name": {"$regex": term, "$options": "i"}},
                {"email": {"$regex": term, "$options": "i"}},
            ]
            if ObjectId.is_valid(search.strip()):
                ors.append({"_id": ObjectId(search.strip())})
            uq["$or"] = ors
        matched_ids = [u["_id"] for u in users_col.find(uq, {"_id": 1}).limit(500)]
        q["user_id"] = {"$in": matched_ids}

    page = max(1, int(page))
    page_size = min(100, max(1, int(page_size)))
    skip = (page - 1) * page_size

    total = wallets_col.count_documents(q)
    docs = list(wallets_col.find(q).sort("updated_at", -1).skip(skip).limit(page_size))

    uid_list = [d["user_id"] for d in docs if d.get("user_id")]
    u_map = {
        str(u["_id"]): u
        for u in users_col.find(
            {"_id": {"$in": uid_list}},
            {"full_name": 1, "email": 1, "user_type": 1, "kyc_status": 1, "is_verified": 1},
        )
    } if uid_list else {}

    items = []
    for d in docs:
        uid_str = str(d.get("user_id"))
        u = u_map.get(uid_str, {})
        limits = _kyc_limits_for_user(u)
        items.append({
            "_id": str(d["_id"]),
            "user_id": uid_str,
            "user_name": u.get("full_name") or "Unknown User",
            "user_email": u.get("email") or "",
            "user_type": u.get("user_type") or "customer",
            "kyc_status": limits["kyc_status"],
            "kyc_tier": limits["kyc_tier"],
            "balance_minor": int(d.get("balance_minor", 0)),
            "available_minor": int(d.get("balance_minor", 0)),
            "escrow_locked_minor": int(d.get("escrow_locked_minor", 0)),
            "pending_withdrawal_minor": int(d.get("pending_withdrawal_minor", 0)),
            "lifetime_earnings_minor": int(d.get("lifetime_earnings_minor", 0)),
            "currency": d.get("currency", "ETB"),
            "status": d.get("status", "active"),
            "frozen_reason": d.get("frozen_reason"),
            "last_reconciled_at": d.get("last_reconciled_at").isoformat() if d.get("last_reconciled_at") else None,
            "updated_at": d.get("updated_at").isoformat() if d.get("updated_at") else None,
        })

    return {
        "summary": summary,
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, (total + page_size - 1) // page_size),
    }


# # ==================================================================
# # Top-up (customer) — FR-49
# # ==================================================================
def initiate_topup(
    *,
    user_id: str,
    amount_minor: int,
    method: str = "card",
) -> dict:
    import uuid
    from datetime import datetime, timezone

    if not is_payments_enabled(SCOPE_GLOBAL) or not is_wallet_enabled():
        raise PaymentsDisabledError("Wallet top-ups are currently disabled by the platform administrator.")
    if amount_minor <= 0:
        raise ValidationError("amount_minor must be positive.")

    w = ensure_wallet(user_id)
    if w["status"] != "active":
        raise BusinessRuleError(f"Wallet is {w['status']}.")

    # Fetch user to check KYC tier limit & provide gateway customer details
    from models.user import find_by_id
    user = find_by_id(user_id) or {}
    limits = _kyc_limits_for_user(user)
    if int(amount_minor) > limits["single_tx_limit_minor"]:
        raise BusinessRuleError(
            f"Top-up exceeds your KYC tier limit ({limits['single_tx_limit_minor'] / 100:.2f} ETB). Verify KYC to increase limits."
        )
    full_name = (user.get("full_name") or "Catchy User").strip()
    parts = full_name.split(" ", 1)
    first_name = parts[0]
    last_name = parts[1] if len(parts) > 1 else "User"

    # ---------- Unique reference per call ----------
    ts = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    rand = uuid.uuid4().hex[:6]
    reference = f"TOPUP-{str(user_id)[-6:]}-{ts}-{rand}"

    from integrations.payment_gateway import get_payment_gateway
    gateway = get_payment_gateway(method)
    intent = gateway.create_intent(
        amount_minor=amount_minor,
        currency=w["currency"],
        reference=reference,
        metadata={
            "email": user.get("email") or "customer@catchyfinote.com",
            "first_name": first_name,
            "last_name": last_name,
            "description": "Wallet top-up",
            "user_id": str(user_id),
        },
    )
    return {
        "intent": intent,
        "wallet_id": str(w["_id"]),
        "reference": reference,           # ← useful for the client
    }


 
def complete_topup(
    *,
    user_id: str,
    amount_minor: int,
    reference_id=None,
    description: str = "Wallet top-up",
) -> dict:
    """Called after gateway confirms topup."""
    w = ensure_wallet(user_id)
    if w["status"] != "active":
        raise BusinessRuleError(f"Wallet is {w['status']}.")

    new_balance = int(w["balance_minor"]) + int(amount_minor)
    txn = append_transaction(
        wallet_id=w["_id"],
        user_id=w["user_id"],
        type="topup",
        amount_minor=int(amount_minor),
        balance_after_minor=new_balance,
        currency=w["currency"],
        reference_type="payment",
        reference_id=reference_id,
        description=description,
    )
    set_balance(w["_id"], new_balance)

    # Notify user (FR-57) — best effort
    try:
        from services.notification_service import enqueue as notify
        notify(
            recipient_id=user_id,
            template_code="wallet.topped_up",
            title="Wallet topped up",
            body=f"Your wallet has been credited with {amount_minor} minor units.",
            payload={"amount_minor": amount_minor, "balance_minor": new_balance},
        )
    except Exception:
        pass

    write_audit(
        module="wallet",
        action="topup",
        entity_type="wallet",
        entity_id=w["_id"],
        after_state={"amount_minor": amount_minor, "balance_minor": new_balance},
        actor_id=w["user_id"],
    )
    return {"transaction": txn, "balance_minor": new_balance}


# ==================================================================
# Debit for payment (customer paying invoice from wallet) — FR-50
# ==================================================================
def debit_for_payment(
    *,
    user_id: str,
    amount_minor: int,
    payment_id,
    description: str = "Payment from wallet",
    actor_id: str | None = None,
) -> dict:
    if not is_payments_enabled(SCOPE_GLOBAL) or not is_wallet_enabled():
        raise PaymentsDisabledError("Wallet-funded payments are currently disabled by the platform administrator.")

    w = ensure_wallet(user_id)
    if w["status"] != "active":
        raise BusinessRuleError(f"Wallet is {w['status']}.")
    if amount_minor <= 0:
        raise ValidationError("amount_minor must be positive.")
    if int(w["balance_minor"]) < int(amount_minor):
        raise BusinessRuleError("Insufficient wallet balance.")

    new_balance = int(w["balance_minor"]) - int(amount_minor)
    txn = append_transaction(
        wallet_id=w["_id"],
        user_id=w["user_id"],
        type="debit",
        amount_minor=-int(amount_minor),
        balance_after_minor=new_balance,
        currency=w["currency"],
        reference_type="payment",
        reference_id=payment_id,
        description=description,
        performed_by=actor_id,
    )
    set_balance(w["_id"], new_balance)

    try:
        from services.notification_service import enqueue as notify
        notify(
            recipient_id=user_id,
            template_code="wallet.debited",
            title="Wallet debited",
            body=f"Wallet debited by {amount_minor} minor units.",
            payload={"amount_minor": amount_minor, "balance_minor": new_balance},
        )
    except Exception:
        pass

    write_audit(
        module="wallet",
        action="debit",
        entity_type="wallet",
        entity_id=w["_id"],
        after_state={"amount_minor": -amount_minor, "balance_minor": new_balance},
        actor_id=ObjectId(actor_id) if actor_id else w["user_id"],
    )
    return {"transaction": txn, "balance_minor": new_balance}


# ==================================================================
# Credit lawyer earnings — FR-51
# ==================================================================
def credit_lawyer_earnings(
    *,
    lawyer_id: str,
    amount_minor: int,
    invoice_id=None,
    description: str = "Lawyer earnings",
) -> dict:
    w = ensure_wallet(lawyer_id)
    if w["status"] != "active":
        raise BusinessRuleError(f"Wallet is {w['status']}.")

    new_balance = int(w["balance_minor"]) + int(amount_minor)
    txn = append_transaction(
        wallet_id=w["_id"],
        user_id=w["user_id"],
        type="credit",
        amount_minor=int(amount_minor),
        balance_after_minor=new_balance,
        currency=w["currency"],
        reference_type="payment",
        reference_id=invoice_id,
        description=description,
    )
    set_balance(w["_id"], new_balance)

    try:
        from services.notification_service import enqueue as notify
        notify(
            recipient_id=lawyer_id,
            template_code="wallet.credited",
            title="Wallet credited",
            body=f"You earned {amount_minor} minor units.",
            payload={"amount_minor": amount_minor, "balance_minor": new_balance},
        )
    except Exception:
        pass

    write_audit(
        module="wallet",
        action="credit_earnings",
        entity_type="wallet",
        entity_id=w["_id"],
        after_state={"amount_minor": amount_minor, "balance_minor": new_balance},
        actor_id=w["user_id"],
    )
    return {"transaction": txn, "balance_minor": new_balance}


# ==================================================================
# Escrow Wallet Operations (Global Best Practice)
# ==================================================================
def lock_escrow_funds(
    *,
    lawyer_id: str,
    amount_minor: int,
    service_request_id=None,
    funded_by=None,
    description: str = "Funds placed in legal escrow",
) -> dict:
    """
    Record the advocate's net allocation in the internal locked balance.
    This ledger entry tracks the app workflow; it does not prove external custody.
    """
    if int(amount_minor) <= 0:
        raise ValidationError("Escrow lock amount must be positive.")
    w = ensure_wallet(lawyer_id)
    if w["status"] != "active":
        raise BusinessRuleError(f"Wallet is {w['status']}.")
    atomic_lock_escrow(w["_id"], int(amount_minor))

    append_transaction(
        wallet_id=w["_id"], user_id=w["user_id"], type="adjustment", amount_minor=0,
        balance_after_minor=int(w.get("balance_minor", 0)), currency=w["currency"],
        reference_type="escrow_lock", reference_id=service_request_id,
        description=description, performed_by=funded_by or w["user_id"],
        escrow_locked_delta_minor=int(amount_minor),
    )
    
    write_audit(
        module="wallet",
        action="escrow_lock",
        entity_type="wallet",
        entity_id=w["_id"],
        after_state={"amount_minor": amount_minor, "service_request_id": str(service_request_id) if service_request_id else None},
        actor_id=funded_by or w["user_id"],
    )
    return {"status": "locked", "amount_minor": amount_minor, "wallet_id": str(w["_id"])}


def release_escrow_funds(
    *,
    lawyer_id: str,
    amount_minor: int,
    service_request_id=None,
    released_by=None,
    description: str = "Escrow release for completed legal service",
) -> dict:
    """
    Release funds from escrow to available spendable balance.
    Appends an immutable entry to the double-entry ledger.
    """
    if int(amount_minor) <= 0:
        raise ValidationError("Escrow release amount must be positive.")
    w = ensure_wallet(lawyer_id)
    if w["status"] != "active":
        raise BusinessRuleError(f"Wallet is {w['status']}.")

    current_bal = int(w.get("balance_minor", 0))
    new_bal = current_bal + int(amount_minor)

    # 1. Update wallet balance compartments atomically
    atomic_release_escrow(w["_id"], int(amount_minor))

    # 2. Append immutable ledger transaction
    txn = append_transaction(
        wallet_id=w["_id"],
        user_id=w["user_id"],
        type="credit",
        amount_minor=int(amount_minor),
        balance_after_minor=new_bal,
        currency=w["currency"],
        reference_type="escrow_release",
        reference_id=service_request_id,
        description=description,
        performed_by=released_by,
        escrow_locked_delta_minor=-int(amount_minor),
    )

    try:
        from services.notification_service import enqueue as notify
        notify(
            recipient_id=lawyer_id,
            template_code="wallet.escrow_released",
            title="Escrow Funds Released",
            body=f"ETB {amount_minor / 100:.2f} has been released from escrow into your available balance.",
            payload={"amount_minor": amount_minor, "balance_minor": new_bal, "service_request_id": str(service_request_id)},
        )
    except Exception:
        pass

    write_audit(
        module="wallet",
        action="escrow_release",
        entity_type="wallet",
        entity_id=w["_id"],
        after_state={"amount_minor": amount_minor, "balance_minor": new_bal, "service_request_id": str(service_request_id)},
        actor_id=released_by or w["user_id"],
    )
    return {"transaction": txn, "balance_minor": new_bal}


def refund_escrow_funds(
    *,
    lawyer_id: str,
    amount_minor: int,
    service_request_id=None,
    client_id=None,
    performed_by=None,
    reason: str = "Escrow refunded to client",
) -> dict:
    """
    Remove an allocated amount from the advocate's locked escrow compartment.
    The caller separately credits any client refund to the client's wallet.
    """
    if int(amount_minor) <= 0:
        raise ValidationError("Escrow refund allocation must be positive.")
    w = ensure_wallet(lawyer_id)
    atomic_refund_escrow(w["_id"], int(amount_minor))

    append_transaction(
        wallet_id=w["_id"], user_id=w["user_id"], type="adjustment", amount_minor=0,
        balance_after_minor=int(w.get("balance_minor", 0)), currency=w["currency"],
        reference_type="escrow_refund", reference_id=service_request_id,
        description=reason, performed_by=performed_by or w["user_id"],
        escrow_locked_delta_minor=-int(amount_minor),
    )
    
    write_audit(
        module="wallet",
        action="escrow_refund",
        entity_type="wallet",
        entity_id=w["_id"],
        after_state={"amount_minor": amount_minor, "service_request_id": str(service_request_id), "reason": reason},
        actor_id=performed_by or w["user_id"],
    )
    return {"status": "refunded", "amount_minor": amount_minor}


def reconcile_wallet(wallet_id: str) -> dict:
    """
    Global Best Practice: Automated reconciliation comparing cached balance with ledger sum.
    """
    from core.collections import Collections
    from core.database import get_collection
    
    w = find_wallet(wallet_id)
    if not w:
        raise NotFoundError("Wallet not found.")
        
    ledger_col = get_collection(Collections.WALLET_TRANSACTIONS)
    txns = list(ledger_col.find({"wallet_id": ObjectId(str(wallet_id))}))
    
    ledger_sum = sum(int(t.get("amount_minor", 0)) for t in txns)
    cached_balance = int(w.get("balance_minor", 0))
    drift = cached_balance - ledger_sum
    
    if drift == 0:
        mark_reconciled(w["_id"])
        
    return {
        "wallet_id": str(w["_id"]),
        "user_id": str(w["user_id"]),
        "cached_balance_minor": cached_balance,
        "ledger_sum_minor": ledger_sum,
        "drift_minor": drift,
        "reconciled": drift == 0,
    }


# ==================================================================
# Withdrawal — debit (funds leave wallet) — FR-52
# ==================================================================
def debit_for_withdrawal(
    *,
    lawyer_id: str,
    amount_minor: int,
    withdrawal_id,
    description: str = "Withdrawal debit",
) -> dict:
    w = ensure_wallet(lawyer_id)
    if w["status"] != "active":
        raise BusinessRuleError(f"Wallet is {w['status']}.")
    if amount_minor <= 0:
        raise ValidationError("amount_minor must be positive.")
    if int(w["balance_minor"]) < int(amount_minor):
        raise BusinessRuleError("Insufficient wallet balance for withdrawal.")

    new_balance = int(w["balance_minor"]) - int(amount_minor)
    txn = append_transaction(
        wallet_id=w["_id"],
        user_id=w["user_id"],
        type="withdrawal",
        amount_minor=-int(amount_minor),
        balance_after_minor=new_balance,
        currency=w["currency"],
        reference_type="withdrawal",
        reference_id=withdrawal_id,
        description=description,
    )
    set_balance(w["_id"], new_balance)

    try:
        from services.notification_service import enqueue as notify
        notify(
            recipient_id=lawyer_id,
            template_code="wallet.withdrawal_debited",
            title="Withdrawal processed",
            body=f"Withdrawal of {amount_minor} minor units debited.",
            payload={"amount_minor": amount_minor, "balance_minor": new_balance},
        )
    except Exception:
        pass

    write_audit(
        module="wallet",
        action="withdrawal_debit",
        entity_type="wallet",
        entity_id=w["_id"],
        after_state={"amount_minor": -amount_minor, "balance_minor": new_balance},
        actor_id=w["user_id"],
    )
    return {"transaction": txn, "balance_minor": new_balance}


# ==================================================================
# Admin adjustments — FR-58
# ==================================================================
def admin_adjust_wallet(
    *,
    user_id: str,
    amount_minor: int,
    reason: str,
    actor_id: str,
) -> dict:
    if not reason or len(reason.strip()) < 3:
        raise ValidationError("A reason (≥3 chars) is required for wallet adjustment.")

    w = ensure_wallet(user_id)
    new_balance = int(w["balance_minor"]) + int(amount_minor)
    if new_balance < 0:
        raise ValidationError("Adjustment would make balance negative.")

    txn_type = "adjustment" if amount_minor >= 0 else "adjustment"
    txn = append_transaction(
        wallet_id=w["_id"],
        user_id=w["user_id"],
        type=txn_type,
        amount_minor=int(amount_minor),
        balance_after_minor=new_balance,
        currency=w["currency"],
        reference_type="manual",
        description=reason,
        performed_by=actor_id,
    )
    set_balance(w["_id"], new_balance)

    write_audit(
        module="wallet",
        action="admin_adjustment",
        entity_type="wallet",
        entity_id=w["_id"],
        before_state={"balance_minor": w["balance_minor"]},
        after_state={"balance_minor": new_balance, "reason": reason},
        actor_id=ObjectId(actor_id),
    )
    return {"transaction": txn, "balance_minor": new_balance}


def admin_freeze_wallet(
    *,
    user_id: str,
    reason: str,
    actor_id: str,
) -> dict:
    if not reason or len(reason.strip()) < 3:
        raise ValidationError("A reason is required to freeze a wallet.")
    w = ensure_wallet(user_id)
    set_status(w["_id"], "frozen", reason=reason)
    write_audit(
        module="wallet",
        action="frozen",
        entity_type="wallet",
        entity_id=w["_id"],
        before_state={"status": w["status"]},
        after_state={"status": "frozen", "reason": reason},
        actor_id=ObjectId(actor_id),
    )
    return find_wallet(w["_id"])


def admin_unfreeze_wallet(*, user_id: str, actor_id: str) -> dict:
    w = ensure_wallet(user_id)
    set_status(w["_id"], "active")
    write_audit(
        module="wallet",
        action="unfrozen",
        entity_type="wallet",
        entity_id=w["_id"],
        before_state={"status": w["status"]},
        after_state={"status": "active"},
        actor_id=ObjectId(actor_id),
    )
    return find_wallet(w["_id"])


def transfer_between_wallets(
    *,
    from_user_id: str,
    to_user_id: str,
    amount_minor: int,
    reason: str = "Wallet transfer",
    actor_id: str | None = None,
) -> dict:
    """Wallet-to-wallet transfer (FR-54) with immutable double-entry ledger records."""
    if not is_payments_enabled(SCOPE_GLOBAL) or not is_wallet_enabled():
        raise PaymentsDisabledError("Wallet transfers are currently disabled by the platform administrator.")

    from_uid = _resolve_target_user_id(from_user_id)
    to_uid = _resolve_target_user_id(to_user_id)
    if from_uid == to_uid:
        raise ValidationError("Cannot transfer to the same wallet.")
    if not amount_minor or int(amount_minor) <= 0:
        raise ValidationError("amount_minor must be positive.")
    if not reason or len(reason.strip()) < 3:
        raise ValidationError("A reason (≥3 chars) is required for wallet transfer.")

    from config.base import BaseConfig
    sender_user = find_by_id(from_uid)
    limits = _kyc_limits_for_user(sender_user)
    cfg_limit = int(getattr(BaseConfig, "WALLET_TRANSFER_LIMIT_MINOR", 1_000_000))
    effective_limit = min(cfg_limit, limits["single_tx_limit_minor"])
    if int(amount_minor) > effective_limit:
        raise BusinessRuleError(
            f"Transfer amount exceeds your KYC tier limit ({effective_limit / 100:.2f} ETB)."
        )

    sender = ensure_wallet(from_uid)
    recipient = ensure_wallet(to_uid)
    if sender["status"] != "active":
        raise BusinessRuleError(f"Sender wallet is {sender['status']}.")
    if recipient["status"] != "active":
        raise BusinessRuleError(f"Recipient wallet is {recipient['status']}.")
    if int(sender["balance_minor"]) < int(amount_minor):
        raise BusinessRuleError("Insufficient wallet balance for transfer.")

    new_sender_bal = int(sender["balance_minor"]) - int(amount_minor)
    new_recipient_bal = int(recipient["balance_minor"]) + int(amount_minor)

    out_txn = append_transaction(
        wallet_id=sender["_id"],
        user_id=sender["user_id"],
        type="transfer_out",
        amount_minor=-int(amount_minor),
        balance_after_minor=new_sender_bal,
        currency=sender["currency"],
        reference_type="transfer",
        reference_id=recipient["_id"],
        description=f"Transfer to {to_uid}: {reason.strip()}",
        performed_by=actor_id or from_uid,
    )
    set_balance(sender["_id"], new_sender_bal)

    in_txn = append_transaction(
        wallet_id=recipient["_id"],
        user_id=recipient["user_id"],
        type="transfer_in",
        amount_minor=int(amount_minor),
        balance_after_minor=new_recipient_bal,
        currency=recipient["currency"],
        reference_type="transfer",
        reference_id=sender["_id"],
        description=f"Transfer from {from_uid}: {reason.strip()}",
        performed_by=actor_id or from_uid,
    )
    set_balance(recipient["_id"], new_recipient_bal)

    write_audit(
        module="wallet",
        action="transfer",
        entity_type="wallet",
        entity_id=sender["_id"],
        after_state={
            "from_user_id": from_uid,
            "to_user_id": to_uid,
            "amount_minor": int(amount_minor),
            "sender_balance_minor": new_sender_bal,
            "recipient_balance_minor": new_recipient_bal,
            "reason": reason.strip(),
        },
        actor_id=ObjectId(actor_id) if actor_id else sender["user_id"],
    )

    try:
        from services.notification_service import enqueue as notify
        notify(
            recipient_id=from_uid,
            template_code="wallet.debited",
            title="Wallet transfer sent",
            body=f"Sent {int(amount_minor) / 100:.2f} ETB.",
            payload={"amount_minor": int(amount_minor), "balance_minor": new_sender_bal},
        )
        notify(
            recipient_id=to_uid,
            template_code="wallet.credited",
            title="Wallet transfer received",
            body=f"Received {int(amount_minor) / 100:.2f} ETB.",
            payload={"amount_minor": int(amount_minor), "balance_minor": new_recipient_bal},
        )
    except Exception:
        pass

    return {
        "from_balance_minor": new_sender_bal,
        "to_balance_minor": new_recipient_bal,
        "out_transaction": out_txn,
        "in_transaction": in_txn,
    }
