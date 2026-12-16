from flask import Blueprint, g, request
from core.response import success, error
from core.permissions import require_authentication, require_permission
from core.feature_flags import require_payments_enabled
from services.addispay_service import AddisPayService
from core.database import get_collection
from core.collections import Collections
from core.logger import get_logger
from core.audit import write_audit
from config.base import BaseConfig
from datetime import datetime, timezone
from bson import ObjectId
from bson.errors import InvalidId
from urllib.parse import urlsplit
import uuid

log = get_logger(__name__)
bp = Blueprint("payments", __name__)
addispay = AddisPayService()


def _fund_service_escrow(service_request_id, payment, now):
    """Record verified payment once, then lock the matching amount in escrow."""
    try:
        request_id = ObjectId(str(service_request_id))
    except Exception:
        log.error("Cannot fund escrow for invalid service request id: %s", service_request_id)
        return

    requests = get_collection(Collections.SERVICE_REQUESTS)
    sr = requests.find_one({"_id": request_id})
    if not sr:
        log.error("Cannot fund escrow; service request not found: %s", service_request_id)
        return

    # The gateway has already confirmed success by the time this helper runs.
    # Persist payment receipt independently of escrow locking so a wallet
    # reconciliation failure never makes a successfully paid request look unpaid.
    requests.update_one(
        {"_id": request_id},
        {"$set": {"payment_status": "paid", "paid_at": sr.get("paid_at") or now,
                  "payment_reference": payment.get("payment_reference"), "updated_at": now}},
    )
    sr = requests.find_one({"_id": request_id}) or sr

    try:
        amount_minor = int(sr.get("price_minor") or 0)
        if amount_minor <= 0:
            amount_minor = int(round(float(payment.get("amount") or 0) * 100))
    except (TypeError, ValueError):
        amount_minor = 0
    lawyer_id = sr.get("lawyer_id") or payment.get("lawyer_id")

    if amount_minor <= 0 or not lawyer_id:
        requests.update_one({"_id": request_id}, {"$set": {
            "payment_status": "paid", "escrow_status": "funding_error",
            "funding_error_reason": "Missing service amount or assigned lawyer", "updated_at": now,
        }})
        log.error("Escrow funding has missing amount or advocate for request %s", service_request_id)
        return

    def mark_held():
        result = requests.update_one(
            {"_id": request_id, "escrow_status": "funding_pending"},
            {"$set": {"escrow_status": "held", "escrow_amount_minor": amount_minor,
                      "escrow_lawyer_locked_minor": lawyer_lock_minor, "updated_at": now},
             "$unset": {"funding_error_reason": ""}},
        )
        if result.modified_count == 1:
            write_audit(
                module="escrow", action="payment_funded", entity_type="service_request",
                entity_id=request_id,
                before_state={"payment_status": sr.get("payment_status"),
                              "escrow_status": sr.get("escrow_status") or "funding_pending"},
                after_state={"payment_status": "paid", "escrow_status": "held",
                             "amount_minor": amount_minor, "lawyer_locked_minor": lawyer_lock_minor},
                actor_id=payment.get("user_id") or sr.get("customer_id"), actor_role="payment_system",
            )
        return result.modified_count == 1

    try:
        from services.wallet_service import lock_escrow_funds
        lawyer_lock_minor = _lawyer_share_minor(lawyer_id, amount_minor)
        if lawyer_lock_minor <= 0:
            raise ValueError("Configured advocate share must be positive")

        # Claim initial funding or an explicit retry. A request already being
        # funded by another callback stays locked until that attempt resolves.
        current_escrow = sr.get("escrow_status")
        if current_escrow in {"held", "awaiting_review", "disputed", "released", "refunded", "partially_released"}:
            return
        if current_escrow == "funding_pending":
            # A previous process may have stopped between the ledger write
            # and final state update. Finalize only if the exact lock exists.
            existing_locked = _request_locked_minor(lawyer_id, request_id)
            if existing_locked == lawyer_lock_minor:
                mark_held()
            return

        claim_filter = {"_id": request_id, "$or": [
            {"escrow_status": {"$in": [None, "unfunded", "funding_error"]}},
            {"escrow_status": {"$exists": False}},
        ]}
        claim = requests.update_one(
            claim_filter,
            {"$set": {"escrow_status": "funding_pending", "escrow_held_at": now,
                      "updated_at": now}},
        )
        claimed = claim.modified_count == 1
        if not claimed:
            return

        existing_locked = _request_locked_minor(lawyer_id, request_id)
        if existing_locked == lawyer_lock_minor:
            # Recovery after the immutable ledger write succeeded but request
            # finalization did not.
            mark_held()
            return
        if existing_locked != 0:
            raise ValueError("Existing request escrow ledger does not match the expected lock amount")

        lock_escrow_funds(
            lawyer_id=str(lawyer_id), amount_minor=lawyer_lock_minor,
            service_request_id=request_id,
            funded_by=payment.get("user_id") or sr.get("customer_id"),
            description=f"Verified client retainer for service request {service_request_id}",
        )
        mark_held()
    except Exception as exc:
        requests.update_one(
            {"_id": request_id, "escrow_status": "funding_pending"},
            {"$set": {"payment_status": "paid", "escrow_status": "funding_error",
                      "funding_error_reason": str(exc)[:500], "updated_at": now}},
        )
        log.exception("Could not lock verified payment in escrow for request %s", service_request_id)


def _lawyer_share_minor(lawyer_id, amount_minor):
    lawyer = get_collection(Collections.USERS).find_one(
        {"_id": ObjectId(str(lawyer_id))}, {"commission_rate": 1}
    ) or {}
    try:
        rate = float(lawyer.get("commission_rate", 0.85))
    except (TypeError, ValueError):
        rate = 0.85
    rate = min(1.0, max(0.0, rate))
    return int(round(int(amount_minor) * rate))


def _request_locked_minor(lawyer_id, request_id):
    """Return the ledger-backed locked balance for one service request."""
    wallet = get_collection(Collections.WALLETS).find_one(
        {"user_id": ObjectId(str(lawyer_id))}, {"_id": 1}
    )
    if not wallet:
        return 0
    entries = get_collection(Collections.WALLET_TRANSACTIONS).find(
        {
            "wallet_id": wallet["_id"],
            "reference_id": ObjectId(str(request_id)),
            "reference_type": {"$in": ["escrow_lock", "escrow_release", "escrow_refund"]},
        },
        {"escrow_locked_delta_minor": 1},
    )
    return sum(int(entry.get("escrow_locked_delta_minor", 0)) for entry in entries)


@bp.get("/escrow")
@require_authentication
def list_escrow_cases():
    """Administrative view of funded, disputed, and in-flight escrow records."""
    roles = g.current_user.get("roles") or []
    if not ({"admin", "finance"} & set(roles)):
        return error("Only administrators and finance officers can review escrow cases.", 403)

    statuses = ["held", "awaiting_review", "disputed", "funding_pending", "funding_error", "release_processing", "arbitration_processing"]
    records = get_collection(Collections.SERVICE_REQUESTS).find(
        {"escrow_status": {"$in": statuses}},
        {"customer_id": 1, "lawyer_id": 1, "customer_name": 1, "lawyer_name": 1,
         "offering_title": 1, "price_minor": 1, "escrow_amount_minor": 1,
         "escrow_lawyer_locked_minor": 1, "currency": 1, "status": 1,
         "payment_status": 1, "escrow_status": 1, "created_at": 1, "delivered_at": 1,
         "inspection_deadline": 1, "disputed_at": 1, "disputed_by": 1,
         "dispute_reason": 1, "dispute_evidence_urls": 1,
         "funding_error_reason": 1},
    ).sort("updated_at", -1).limit(200)

    rows = list(records)
    funded_rows = [row for row in rows if row.get("escrow_status") in ("held", "awaiting_review", "disputed")]
    lawyer_ids = set()
    for row in funded_rows:
        try:
            if row.get("lawyer_id"):
                lawyer_ids.add(ObjectId(str(row["lawyer_id"])))
        except Exception:
            continue
    request_ids = {row["_id"] for row in funded_rows}
    wallets = get_collection(Collections.WALLETS)
    ledger = get_collection(Collections.WALLET_TRANSACTIONS)
    wallet_map = {
        str(wallet["user_id"]): wallet["_id"]
        for wallet in wallets.find({"user_id": {"$in": list(lawyer_ids)}}, {"user_id": 1})
    } if lawyer_ids else {}
    wallet_ids = list(wallet_map.values())
    locked_by_request = {}
    if wallet_ids and request_ids:
        for balance in ledger.aggregate([
            {"$match": {
                "wallet_id": {"$in": wallet_ids},
                "reference_id": {"$in": list(request_ids)},
                "reference_type": {"$in": ["escrow_lock", "escrow_release", "escrow_refund"]},
            }},
            {"$group": {
                "_id": "$reference_id",
                "locked_minor": {"$sum": {"$ifNull": ["$escrow_locked_delta_minor", 0]}},
            }},
        ]):
            locked_by_request[str(balance["_id"])] = int(balance.get("locked_minor") or 0)

    items = []
    for row in rows:
        gross_minor = int(row.get("escrow_amount_minor") or row.get("price_minor") or 0)
        lawyer_id = row.get("lawyer_id")
        locked_minor = locked_by_request.get(str(row["_id"]), 0)
        required_locked_minor = int(row.get("escrow_lawyer_locked_minor") or 0)
        if required_locked_minor <= 0 and gross_minor > 0 and lawyer_id:
            required_locked_minor = _lawyer_share_minor(lawyer_id, gross_minor)
        funds_verified = (
            row.get("escrow_status") in ("held", "awaiting_review", "disputed")
            and required_locked_minor > 0 and locked_minor >= required_locked_minor
        )
        items.append({
            "_id": str(row["_id"]),
            "customer_id": str(row.get("customer_id") or ""),
            "lawyer_id": str(row.get("lawyer_id") or ""),
            "customer_name": row.get("customer_name") or "Client",
            "lawyer_name": row.get("lawyer_name") or "Advocate",
            "offering_title": row.get("offering_title") or "Legal service",
            "price_minor": gross_minor,
            "currency": row.get("currency") or "ETB",
            "status": row.get("status"),
            "payment_status": row.get("payment_status"),
            "escrow_status": row.get("escrow_status"),
            "escrow_funds_verified": funds_verified,
            "created_at": row.get("created_at"),
            "delivered_at": row.get("delivered_at"),
            "inspection_deadline": row.get("inspection_deadline"),
            "disputed_at": row.get("disputed_at"),
            "disputed_by": str(row.get("disputed_by") or "") or None,
            "dispute_reason": row.get("dispute_reason"),
            "dispute_evidence_urls": row.get("dispute_evidence_urls") or [],
            "funding_error_reason": row.get("funding_error_reason"),
        })
    return success({"items": items})


@bp.post("/escrow/<service_request_id>/retry-funding")
@require_authentication
def retry_escrow_funding(service_request_id):
    """Finance/admin retry for a paid service whose wallet escrow lock failed."""
    roles = set(g.current_user.get("roles") or [])
    if not (roles & {"admin", "finance"}):
        return error("Only administrators and finance officers can retry escrow funding.", 403)
    try:
        request_id = ObjectId(service_request_id)
    except Exception:
        return error("Invalid service request ID format.", 400)

    request_doc = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": request_id})
    if not request_doc:
        return error("Service request not found.", 404)
    if request_doc.get("escrow_status") != "funding_error":
        return error("Only escrow requests in funding_error can be retried.", 409)

    payment = get_collection(Collections.PAYMENTS).find_one({
        "service_request_id": str(request_id), "status": "success",
    })
    if not payment:
        return error("No successful payment is available to fund this escrow.", 409)

    _fund_service_escrow(request_id, payment, datetime.now(timezone.utc))
    updated_request = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": request_id}) or request_doc
    write_audit(
        module="escrow", action="funding_retry_requested", entity_type="service_request",
        entity_id=request_id, before_state={"escrow_status": "funding_error"},
        after_state={"escrow_status": updated_request.get("escrow_status"),
                     "funding_error_reason": updated_request.get("funding_error_reason")},
        actor_id=ObjectId(g.current_user["id"]),
    )
    if updated_request.get("escrow_status") != "held":
        return error("Escrow funding still needs reconciliation.", 409, details={
            "escrow_status": updated_request.get("escrow_status"),
            "reason": updated_request.get("funding_error_reason"),
        })
    return success({"service_request_id": str(request_id), "escrow_status": "held"},
                   message="Escrow funding reconciled successfully.")


@bp.post("/create-order")
@require_authentication
def create_order():
    require_payments_enabled()

    print("\n" + "="*60)
    print(" [CREATE ORDER] Route hit!")
    
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        print(" [CREATE ORDER] Invalid or missing JSON payload")
        return error("Invalid or missing JSON payload", 400)

    temp_ref = uuid.uuid4().hex
    now = datetime.now(timezone.utc)

    metadata = body.get("metadata") if isinstance(body.get("metadata"), dict) else {}
    service_request_id = body.get("service_request_id") or metadata.get("service_request_id")
    if not service_request_id:
        return error("service_request_id is required.", 400)

    try:
        sr_query_id = ObjectId(service_request_id) if not isinstance(service_request_id, ObjectId) else service_request_id
    except InvalidId:
        return error("Invalid service_request_id format.", 400)

    # 1. Fetch Service Request
    service_request = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": sr_query_id})
    if not service_request:
        return error("Service request not found.", 404)

    if str(service_request.get("customer_id")) != str(g.current_user["id"]):
        return error("Only the client on this service request can start its payment.", 403)
    if str(service_request.get("payment_status", "")).lower() == "paid":
        return error("This service request is already paid.", 409)
    if str(service_request.get("status", "")).lower() in {"cancelled", "rejected", "completed", "disputed"}:
        return error("This service request is no longer eligible for payment.", 409)
    existing_order = get_collection(Collections.PAYMENTS).find_one({
        "service_request_id": str(sr_query_id),
        "status": {"$in": ["pending_order", "order_created", "payment_initiated", "success"]},
    })
    if existing_order:
        return error("A payment attempt already exists. Verify its status before starting another payment.", 409)

    lawyer_id = service_request.get("lawyer_id")
    if not lawyer_id:
        return error("No lawyer assigned to this service request yet.", 400)

    lawyer_query_id = ObjectId(lawyer_id) if not isinstance(lawyer_id, ObjectId) else lawyer_id
    
    # 2. Fetch Lawyer Profile
    lawyer_profile = get_collection(Collections.USERS).find_one({"_id": lawyer_query_id})
    if not lawyer_profile:
        return error("Assigned lawyer profile not found.", 404)

    offering = {}
    if service_request.get("service_offering_id"):
        offering = get_collection(Collections.SERVICE_OFFERINGS).find_one(
            {"_id": ObjectId(str(service_request["service_offering_id"]))}, {"price_minor": 1, "currency": 1}
        ) or {}
    amount_minor = int(service_request.get("price_minor") or (offering.get("price_minor") if offering else 0) or 0)
    if amount_minor <= 0:
        return error("The service request has no valid payment amount.", 400)
    total_amount = amount_minor / 100.0
    currency = service_request.get("currency") or offering.get("currency") or "ETB"
    print(f" [CREATE ORDER] Amount: {total_amount} ETB | Lawyer: {lawyer_profile.get('full_name')}")

    order_claim = get_collection(Collections.SERVICE_REQUESTS).update_one(
        {
            "_id": sr_query_id,
            "customer_id": ObjectId(str(g.current_user["id"])),
            "payment_status": {"$ne": "paid"},
            "payment_order_pending": {"$ne": True},
            "status": {"$nin": ["cancelled", "rejected", "completed", "disputed"]},
        },
        {"$set": {"payment_order_pending": True, "payment_order_started_at": now}},
    )
    if order_claim.modified_count != 1:
        return error("A payment attempt is already starting or this request is no longer payable.", 409)

    # # 3. Ngrok URLs
    # NGROK_BASE_URL = "https://b800-102-213-70-96.ngrok-free.app"
    # success_callback_url = f"{NGROK_BASE_URL}/api/v1/payments/webhook"
    # error_callback_url = f"{NGROK_BASE_URL}/api/v1/payments/webhook"
    
    # #  Point redirect to your React frontend instead of Flask
    # redirect_url = "http://localhost:5173/app/service-offerings/requests/me" 


    # 3. Callback URLs centrally managed from BaseConfig
    success_callback_url = BaseConfig.ADDISPAY_SUCCESS_CALLBACK_URL
    error_callback_url = BaseConfig.ADDISPAY_ERROR_CALLBACK_URL
    redirect_url = BaseConfig.FRONTEND_PAYMENT_REDIRECT_URL

    print(f" [CREATE ORDER] Callback URLs configured:")
    print(f"      success_callback_url -> '{success_callback_url}'")
    print(f"      error_callback_url   -> '{error_callback_url}'")
    print(f"      redirect_url         -> '{redirect_url}'")


    # Store the allocation totals for later settlement without copying account
    # numbers into the payment record or paying beneficiaries at checkout.
    lawyer_share_minor = _lawyer_share_minor(lawyer_query_id, amount_minor)
    payout_split = {
        "lawyer_share_minor": lawyer_share_minor,
        "platform_share_minor": amount_minor - lawyer_share_minor,
        "commission_rate": round(lawyer_share_minor / amount_minor, 4),
    }

    # 5. Create Payment Record
    payment_doc = {
        "payment_reference": temp_ref,
        "temp_ref": temp_ref, 
        "user_id": g.current_user["id"],
        "amount": total_amount,
        "currency": currency,
        "status": "pending_order",
        "gateway": "addispay",
        "service_request_id": str(sr_query_id),
        "lawyer_id": str(lawyer_query_id),
        "split_breakdown": payout_split,
        "metadata": metadata,
        "created_at": now,
        "updated_at": now,
        "status_history": [{"status": "pending_order", "at": now, "source": "system"}]
    }
    try:
        get_collection(Collections.PAYMENTS).insert_one(payment_doc)
    except Exception:
        get_collection(Collections.SERVICE_REQUESTS).update_one(
            {"_id": sr_query_id},
            {"$unset": {"payment_order_pending": "", "payment_order_started_at": ""}},
        )
        raise
    print(f" [CREATE ORDER] Saved pending payment record: {temp_ref}")

    # 6. Call AddisPay
    try:
        response = addispay.create_order(
            total_amount=total_amount,
            currency=currency,
            first_name=body.get("first_name", g.current_user.get("full_name", "Client").split()[0]),
            last_name=body.get("last_name", "User"),
            email=body.get("email", g.current_user.get("email", "client@example.com")),
            redirect_url=redirect_url,
            success_callback_url=success_callback_url,
            error_callback_url=error_callback_url,
            order_reason=body.get("order_reason", "Legal Service Fee"),
            order_detail=body.get("order_detail", {"amount": total_amount, "description": "Legal consultation fee"}),
            account_number=body.get("account_number"),
            session_expired=body.get("session_expired", "5000"),
            beneficiaries=[],
            message=body.get("message", "Payment for legal services")
        )
    except Exception:
        get_collection(Collections.PAYMENTS).update_one(
            {"temp_ref": temp_ref},
            {"$set": {"status": "failed", "updated_at": datetime.now(timezone.utc)},
             "$push": {"status_history": {"status": "failed", "at": datetime.now(timezone.utc), "source": "addispay_order_error"}}},
        )
        get_collection(Collections.SERVICE_REQUESTS).update_one(
            {"_id": sr_query_id},
            {"$unset": {"payment_order_pending": "", "payment_order_started_at": ""}},
        )
        raise

    addispay_data = response.get("data", {})
    checkout_url = addispay_data.get("checkout_url")
    addispay_uuid = addispay_data.get("uuid")
    addispay_tx_ref = addispay_data.get("tx_ref")

    # 7. Update status
    if addispay_uuid:
        get_collection(Collections.PAYMENTS).update_one(
            {"temp_ref": temp_ref},
            {
                "$set": {
                    "addispay_uuid": addispay_uuid,
                    "addispay_tx_ref": addispay_tx_ref,
                    "status": "order_created",
                    "updated_at": datetime.now(timezone.utc)
                },
                "$push": {
                    "status_history": {"status": "order_created", "at": datetime.now(timezone.utc), "source": "addispay"}
                }
            }
        )
        print(f" [CREATE ORDER] Order created with AddisPay UUID: {addispay_uuid}")
    else:
        get_collection(Collections.PAYMENTS).update_one(
            {"temp_ref": temp_ref},
            {"$set": {"status": "failed", "updated_at": datetime.now(timezone.utc)},
             "$push": {"status_history": {"status": "failed", "at": datetime.now(timezone.utc), "source": "addispay_order_missing_uuid"}}},
        )

    get_collection(Collections.SERVICE_REQUESTS).update_one(
        {"_id": sr_query_id},
        {"$unset": {"payment_order_pending": "", "payment_order_started_at": ""}},
    )

    if not addispay_uuid or not checkout_url:
        return error("The payment provider did not return a checkout link. Verify payment status before retrying.", 502)

    return success({
        "checkout_url": checkout_url,
        "uuid": addispay_uuid,
        "addispay_response": response
    })


@bp.post("/initiate-payment")
@require_authentication
def initiate_payment():
    require_payments_enabled()
    body = request.get_json(silent=True)
    if not body:
        return error("Invalid or missing JSON payload", 400)
    
    # 1. Call AddisPay Initiate
    response = addispay.initiate_payment(
        order_uuid=body["uuid"],
        account_number=body["account_number"],
        total_amount=body["total_amount"],
        payment_provider=body["payment_provider"]
    )

    # 2. Update status to payment_initiated
    get_collection(Collections.PAYMENTS).update_one(
        {"addispay_uuid": body["uuid"]},
        {
            "$set": {"status": "payment_initiated", "payment_provider": body["payment_provider"],
                     "amount_minor": int(round(float(body["total_amount"]) * 100)),
                     "updated_at": datetime.now(timezone.utc)},
            "$push": {"status_history": {"status": "payment_initiated", "at": datetime.now(timezone.utc), "source": "system"}}
        }
    )

    return success(response, message="Payment initiated successfully.")

@bp.route("/webhook", methods=["GET", "POST"], strict_slashes=False)
def addispay_webhook():
    if request.method == "GET":
        return success({
            "status": "healthy",
            "listener": "AddisPay Webhook Listener",
            "time": datetime.now(timezone.utc).isoformat()
        }, message="AddisPay webhook listener is active and reachable.")

    payload_body = request.get_data(cache=True)
    raw_payload = request.get_json(silent=True)
    if raw_payload is None and request.form:
        raw_payload = request.form.to_dict(flat=True)
    payload = raw_payload if isinstance(raw_payload, dict) else {}
    event = payload.get("data") if isinstance(payload.get("data"), dict) else payload
    signature_header_name = getattr(BaseConfig, "ADDISPAY_SIGNATURE_HEADER", "X-Webhook-Signature")
    header_sig = request.headers.get(signature_header_name)
    body_sig = event.get("signature") or payload.get("signature")
    signature = header_sig or body_sig or ""
    signature_source = "header" if header_sig else ("body" if body_sig else "none")
    tx_ref = next((event.get(key) for key in (
        "tx_ref", "nonce", "order_id", "uuid", "order_uuid", "transaction_id", "reference"
    ) if event.get(key) not in (None, "")), None)
    now = datetime.now(timezone.utc)
    attempt_id = uuid.uuid4().hex

    # Keep a trace of every delivery, including invalid signatures, while
    # excluding signatures and customer account/contact data from the log.
    sensitive = {"signature", "account_number", "email", "phone", "first_name", "last_name", "authorization", "token", "api_key", "secret"}
    def safe_payload(value):
        if isinstance(value, dict):
            return {key: ("<redacted>" if key.lower() in sensitive else safe_payload(item))
                    for key, item in value.items()}
        if isinstance(value, list):
            return [safe_payload(item) for item in value[:100]]
        if isinstance(value, str) and len(value) > 500:
            return value[:500] + "…"
        return value

    webhook_logs = get_collection(Collections.ADDISPAY_WEBHOOK_LOGS)
    webhook_logs.insert_one({
        "_id": attempt_id, "provider": "addispay", "payload": safe_payload(payload),
        "signature_source": signature_source, "signature_valid": None,
        "outcome": "received", "transaction_reference": str(tx_ref)[:200] if tx_ref else None,
        "received_at": now, "remote_addr": request.remote_addr,
    })

    def record_outcome(outcome, *, detail=None, payment_id=None):
        changed_at = datetime.now(timezone.utc)
        update = {"outcome": outcome, "processed_at": changed_at}
        if detail:
            update["detail"] = str(detail)[:500]
        if payment_id:
            update["payment_id"] = payment_id
        webhook_logs.update_one({"_id": attempt_id}, {"$set": update})
        write_audit(
            module="payment", action=f"addispay_webhook_{outcome}", entity_type="payment",
            entity_id=payment_id or (str(tx_ref)[:200] if tx_ref else attempt_id),
            actor_role="addispay", after_state={"outcome": outcome, "detail": str(detail)[:300] if detail else None},
            extra={"webhook_attempt_id": attempt_id, "signature_source": signature_source},
        )

    write_audit(
        module="payment", action="addispay_webhook_received", entity_type="payment",
        entity_id=str(tx_ref)[:200] if tx_ref else attempt_id, actor_role="addispay",
        after_state={"outcome": "received"}, extra={"webhook_attempt_id": attempt_id},
    )

    is_valid = addispay.verify_webhook_signature(payload_body, signature)
    webhook_logs.update_one({"_id": attempt_id}, {"$set": {"signature_valid": is_valid}})
    if not is_valid:
        record_outcome("rejected_signature", detail="Signature verification failed")
        log.warning("Rejected AddisPay webhook attempt %s; signature verification failed", attempt_id)
        return "Invalid signature", 401

    if raw_payload is None or not event:
        record_outcome("malformed_payload", detail="Expected a JSON object with event fields")
        return "Malformed payload", 400

    status_value = next((event.get(key) for key in ("payment_status", "status", "paymentState")
                         if event.get(key) not in (None, "")), None)
    if not tx_ref or status_value is None:
        record_outcome("malformed_payload", detail="Missing transaction reference or payment status")
        return "Malformed payload", 400

    normalized_status = str(status_value).strip().lower()
    if normalized_status in {"success", "successful", "completed", "paid"}:
        internal_status = "success"
    elif normalized_status in {"failed", "failure", "cancelled", "canceled", "expired", "declined", "rejected"}:
        internal_status = "failed"
    else:
        record_outcome("ignored_nonterminal_status", detail=f"Provider status: {normalized_status}")
        return "Webhook received", 200

    payments = get_collection(Collections.PAYMENTS)
    reference_query = {"$or": [
        {"addispay_tx_ref": tx_ref}, {"addispay_uuid": tx_ref}, {"payment_reference": tx_ref},
        {"temp_ref": tx_ref},
    ]}
    current_payment = payments.find_one(reference_query)
    if not current_payment:
        record_outcome("unmatched_payment", detail="No local payment matched this provider reference")
        log.warning("AddisPay webhook %s did not match a local payment", attempt_id)
        return "Webhook received", 200

    current_status = str(current_payment.get("status") or "").lower()
    if current_status in {"success", "refunded"} or current_status == internal_status:
        record_outcome("duplicate_or_stale", detail=f"Payment already has terminal status {current_status}",
                       payment_id=str(current_payment["_id"]))
        return "Webhook received", 200

    # A late failure callback must never reverse a previously successful payment.
    transition_query = {
        "_id": current_payment["_id"],
        "status": current_payment.get("status"),
    }
    transition_time = datetime.now(timezone.utc)
    updated_payment = payments.find_one_and_update(
        transition_query,
        {"$set": {"status": internal_status, "gateway_response": safe_payload(payload),
                   "updated_at": transition_time,
                   **({"paid_at": transition_time} if internal_status == "success" else {})},
         "$push": {"status_history": {"status": internal_status, "at": transition_time, "source": "webhook"}}},
        return_document=True,
    )
    if not updated_payment:
        record_outcome("duplicate_or_stale", detail="Payment changed during callback processing",
                       payment_id=str(current_payment["_id"]))
        return "Webhook received", 200

    record_outcome("payment_status_updated", detail=f"Payment status set to {internal_status}",
                   payment_id=str(updated_payment["_id"]))
    if internal_status != "success":
        return "Webhook processed", 200

    service_request_id = updated_payment.get("service_request_id")
    if service_request_id:
        try:
            query_id = ObjectId(str(service_request_id))
            _fund_service_escrow(service_request_id, updated_payment, transition_time)
            sr_doc = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": query_id}) or {}
            record_outcome("escrow_reconciliation", detail=f"Escrow status: {sr_doc.get('escrow_status', 'missing')}",
                           payment_id=str(updated_payment["_id"]))

            try:
                from models.invoice import find_by_reference, create_invoice, record_payment_on_invoice
                amount_minor = int(round(float(updated_payment.get("amount") or 0) * 100))
                inv = find_by_reference(reference_type="service", reference_id=query_id)
                if not inv and amount_minor > 0:
                    lawyer_id = updated_payment.get("lawyer_id") or sr_doc.get("lawyer_id")
                    payer_id = updated_payment.get("user_id") or sr_doc.get("customer_id")
                    title = sr_doc.get("offering_title") or sr_doc.get("title") or "Legal Service Fee"
                    inv = create_invoice(
                        issuer_id=lawyer_id, payer_id=payer_id, reference_type="service", reference_id=query_id,
                        line_items=[{"description": title, "qty": 1, "unit_price_minor": amount_minor,
                                     "total_minor": amount_minor}],
                        currency=updated_payment.get("currency", "ETB"), case_id=sr_doc.get("case_id"),
                        pilot_mode=False,
                    )
                if inv and not inv.get("is_immutable") and amount_minor > 0:
                    record_payment_on_invoice(invoice_id=inv["_id"], amount_minor=amount_minor)
                if inv:
                    payments.update_one({"_id": updated_payment["_id"]}, {"$set": {"invoice_id": inv["_id"]}})
            except Exception:
                log.exception("Invoice reconciliation failed for AddisPay webhook %s", attempt_id)
                record_outcome("invoice_reconciliation_error", detail="Invoice reconciliation failed",
                               payment_id=str(updated_payment["_id"]))
        except Exception:
            log.exception("Escrow reconciliation failed for AddisPay webhook %s", attempt_id)
            record_outcome("escrow_reconciliation_error", detail="Escrow reconciliation failed",
                           payment_id=str(updated_payment["_id"]))
            # Keep the provider callback acknowledged: payment is recorded as
            # successful and the admin reconciliation queue must handle escrow.

    return "Webhook processed", 200


@bp.get("/verify/<ref>")
@require_authentication
def verify_payment_status(ref):
    """
    Verify payment status by AddisPay UUID, transaction reference, internal payment reference,
    or service_request_id. Reconciles service request, escrow state, and creates invoice if AddisPay confirms payment.
    """
    pay_col = get_collection(Collections.PAYMENTS)
    payment = pay_col.find_one({
        "$or": [
            {"service_request_id": str(ref)},
            {"addispay_tx_ref": ref},
            {"addispay_uuid": ref},
            {"payment_reference": ref},
            {"temp_ref": ref},
        ]
    })

    if not payment:
        # Check if ref is a service request ID directly
        try:
            sr_obj = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": ObjectId(ref)})
            if sr_obj and sr_obj.get("payment_reference"):
                payment = pay_col.find_one({"payment_reference": sr_obj["payment_reference"]})
        except Exception:
            pass

    if not payment:
        return error("Payment not found", 404)

    # Fetch corresponding service request for escrow state
    sr_id = payment.get("service_request_id")
    sr_doc = None
    if sr_id:
        try:
            q_sr = ObjectId(sr_id) if not isinstance(sr_id, ObjectId) else sr_id
            sr_doc = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": q_sr})
        except Exception:
            pass

    user_id = str(g.current_user["id"])
    roles = g.current_user.get("roles") or []
    is_party = user_id in {
        str(payment.get("user_id") or ""),
        str(payment.get("payer_id") or ""),
        str(payment.get("lawyer_id") or ""),
    }
    if sr_doc:
        is_party = is_party or user_id in {
            str(sr_doc.get("customer_id") or ""),
            str(sr_doc.get("lawyer_id") or ""),
        }
    if "admin" not in roles and not is_party:
        return error("Access denied. You are not a party to this payment.", 403)

    # A payment can be successful while escrow funding is waiting for wallet
    # reconciliation. Let the customer/admin verify action safely retry that
    # funding step after the underlying wallet issue has been corrected.
    if payment.get("status") == "success":
        if sr_doc and sr_doc.get("escrow_status") == "funding_error":
            _fund_service_escrow(sr_id, payment, datetime.now(timezone.utc))
            sr_doc = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": sr_doc["_id"]}) or sr_doc
        return success({
            "status": "success",
            "payment_reference": payment.get("payment_reference"),
            "amount": payment.get("amount"),
            "currency": payment.get("currency", "ETB"),
            "paid": True,
            "escrow_status": sr_doc.get("escrow_status", "funding_error") if sr_doc else "funding_error",
        })

    # If still pending, attempt live verification from AddisPay
    order_uuid = payment.get("addispay_uuid") or (ref if len(ref) > 20 else None)
    if order_uuid:
        try:
            status_resp = addispay.get_order_status(order_uuid)
            order_data = status_resp.get("data") or {}
            ext_status = order_data.get("payment_status") or order_data.get("status") or status_resp.get("status")

            if str(ext_status).lower() in ["success", "successful", "completed", "paid", "200"]:
                now = datetime.now(timezone.utc)
                pay_col.update_one(
                    {"_id": payment["_id"]},
                    {
                        "$set": {
                            "status": "success",
                            "gateway_response": order_data,
                            "updated_at": now,
                        },
                        "$push": {
                            "status_history": {"status": "success", "at": now, "source": "verify_api"}
                        }
                    }
                )

                # Reconcile service request & place in escrow
                if sr_id:
                    try:
                        q_id = ObjectId(sr_id) if not isinstance(sr_id, ObjectId) else sr_id
                        _fund_service_escrow(sr_id, payment, now)
                        sr_doc = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": q_id}) or sr_doc

                        # Reconcile invoice
                        from models.invoice import find_by_reference, create_invoice, record_payment_on_invoice
                        inv = find_by_reference(reference_type="service", reference_id=q_id)
                        amt_minor = int(round(float(payment.get("amount", 0)) * 100))
                        if not inv and amt_minor > 0:
                            req_doc = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": q_id}) or {}
                            inv = create_invoice(
                                issuer_id=payment.get("lawyer_id") or req_doc.get("lawyer_id"),
                                payer_id=payment.get("user_id") or req_doc.get("client_id"),
                                reference_type="service",
                                reference_id=q_id,
                                line_items=[{
                                    "description": req_doc.get("title") or "Legal Service Fee",
                                    "qty": 1,
                                    "unit_price_minor": amt_minor,
                                    "total_minor": amt_minor,
                                }],
                                currency=payment.get("currency", "ETB"),
                                pilot_mode=False,
                            )
                        if inv and not inv.get("is_immutable") and amt_minor > 0:
                            record_payment_on_invoice(invoice_id=inv["_id"], amount_minor=amt_minor)
                    except Exception as err:
                        log.error(f"Failed to reconcile invoice in verify_payment: {err}")

                return success({
                    "status": "success",
                    "payment_reference": payment.get("payment_reference"),
                    "amount": payment.get("amount"),
                    "paid": True,
                    "escrow_status": sr_doc.get("escrow_status", "funding_error") if sr_doc else "funding_error",
                })
        except Exception as check_err:
            log.warning(f"Live verify check failed: {check_err}")

    return success({
        "status": payment.get("status", "pending"),
        "payment_reference": payment.get("payment_reference"),
        "amount": payment.get("amount"),
        "paid": payment.get("status") == "success",
        "escrow_status": sr_doc.get("escrow_status", "unfunded") if sr_doc else "unfunded",
    })


@bp.post("/escrow/<service_request_id>/release")
@require_authentication
def release_escrow(service_request_id):
    """
    Release held service funds to the advocate after explicit customer confirmation.
    """
    sr_col = get_collection(Collections.SERVICE_REQUESTS)
    try:
        q_id = ObjectId(service_request_id) if not isinstance(service_request_id, ObjectId) else service_request_id
    except Exception:
        return error("Invalid service request ID format", 400)

    sr = sr_col.find_one({"_id": q_id})
    if not sr:
        return error("Service request not found", 404)

    is_customer = str(sr.get("customer_id")) == str(g.current_user["id"])
    if not is_customer:
        return error("Only the client on this service request can confirm release.", 403)

    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return error("JSON body required.", 400)
    if body.get("confirm") is not True:
        return error("Explicit confirmation is required to release escrow.", 400)

    if str(sr.get("payment_status", "")).lower() != "paid":
        return error("Cannot release escrow: service retainer is not yet funded.", 400)

    if sr.get("status") != "delivered":
        return error("The advocate must submit the deliverable before release.", 400)

    if sr.get("escrow_status") == "disputed":
        return error("Escrow is frozen while the dispute is under review.", 409)

    if sr.get("escrow_status") == "released":
        return success({
            "message": "Escrow already released to the lawyer.",
            "escrow_status": "released",
            "released_at": sr.get("escrow_released_at"),
        })

    if sr.get("escrow_status") not in ("held", "awaiting_review"):
        return error("Escrow is not in a releasable state. Contact an administrator for review.", 409)

    amount_minor = int(sr.get("escrow_amount_minor") or sr.get("price_minor") or 0)
    if not amount_minor and sr.get("service_offering_id"):
        try:
            offering = get_collection(Collections.SERVICE_OFFERINGS).find_one({"_id": ObjectId(str(sr["service_offering_id"]))})
            amount_minor = int((offering or {}).get("price_minor") or 0)
        except Exception:
            amount_minor = 0
    if not amount_minor:
        pay = get_collection(Collections.PAYMENTS).find_one({"service_request_id": str(q_id), "status": "success"})
        try:
            amount_minor = int(round(float((pay or {}).get("amount") or 0) * 100))
        except (TypeError, ValueError):
            amount_minor = 0
    lawyer_payout_minor = int(sr.get("escrow_lawyer_locked_minor") or 0)
    if lawyer_payout_minor <= 0 and amount_minor > 0 and sr.get("lawyer_id"):
        lawyer_payout_minor = _lawyer_share_minor(sr["lawyer_id"], amount_minor)
    if lawyer_payout_minor <= 0 or not sr.get("lawyer_id"):
        return error("Escrow amount or advocate account is missing. Contact an administrator.", 409)
    if _request_locked_minor(sr["lawyer_id"], q_id) < lawyer_payout_minor:
        return error("Held funds are insufficient for release. The payment requires administrator reconciliation.", 409)

    now = datetime.now(timezone.utc)
    # Claim the release with a compare-and-set so concurrent requests cannot pay twice.
    claimed = sr_col.update_one(
        {"_id": q_id, "escrow_status": {"$in": ["held", "awaiting_review"]}, "status": "delivered"},
        {"$set": {"escrow_status": "release_processing", "escrow_release_started_at": now}},
    )
    if claimed.modified_count != 1:
        return error("Escrow changed while this action was being processed. Refresh and try again.", 409)

    # ── Release funds to advocate wallet (Global Best Practice) ──
    try:
        from services.wallet_service import release_escrow_funds
        release_escrow_funds(
            lawyer_id=str(sr["lawyer_id"]),
            amount_minor=lawyer_payout_minor,
            service_request_id=q_id,
            released_by=ObjectId(g.current_user["id"]),
            description=f"Escrow released for Service Request {service_request_id}",
        )
    except Exception as e:
        log.exception("Failed to credit lawyer wallet on escrow release")
        # Keep the processing lock: the wallet may have changed before a later
        # ledger write failed. An operator must reconcile before any retry.
        return error("Release is under reconciliation. Do not retry; contact an administrator.", 503)

    finalized = sr_col.update_one(
        {"_id": q_id, "escrow_status": "release_processing"},
        {
            "$set": {
                "status": "completed",
                "escrow_status": "released",
                "escrow_released_at": now,
                "escrow_released_by": ObjectId(g.current_user["id"]),
                "escrow_lawyer_payout_minor": lawyer_payout_minor,
                "updated_at": now,
            }
        }
    )
    if finalized.modified_count != 1:
        log.error("Escrow wallet release completed but service request finalization failed: %s", service_request_id)
        return error("Wallet transfer completed but the escrow record needs administrator reconciliation.", 503)

    write_audit(
        module="escrow", action="customer_release", entity_type="service_request", entity_id=q_id,
        before_state={"escrow_status": sr.get("escrow_status"), "status": sr.get("status")},
        after_state={"escrow_status": "released", "payout_minor": lawyer_payout_minor},
        actor_id=ObjectId(g.current_user["id"]),
    )

    log.info(f"Escrow released for Service Request {service_request_id} by {g.current_user['id']}")

    return success({
        "message": "Escrow retainer successfully released to the advocate.",
        "escrow_status": "released",
        "released_at": now.isoformat(),
        "service_status": "completed",
        "payout_minor": lawyer_payout_minor,
    })


@bp.post("/escrow/<service_request_id>/dispute")
@require_authentication
def dispute_escrow(service_request_id):
    """
    Client or advocate raises a formal dispute over deliverable quality or terms.
    Transitions escrow into 'disputed' state pending administrative arbitration.
    """
    sr_col = get_collection(Collections.SERVICE_REQUESTS)
    try:
        q_id = ObjectId(service_request_id) if not isinstance(service_request_id, ObjectId) else service_request_id
    except Exception:
        return error("Invalid service request ID format", 400)

    sr = sr_col.find_one({"_id": q_id})
    if not sr:
        return error("Service request not found", 404)

    is_customer = str(sr.get("customer_id")) == str(g.current_user["id"])
    is_lawyer = str(sr.get("lawyer_id")) == str(g.current_user["id"])
    if not (is_customer or is_lawyer):
        return error("Only the client or advocate on this service request may open a dispute.", 403)

    if sr.get("escrow_status") == "released":
        return error("Cannot dispute: escrow funds have already been released to the advocate.", 400)

    if str(sr.get("payment_status", "")).lower() != "paid" or sr.get("escrow_status") not in ("held", "awaiting_review"):
        return error("Only funded escrow that has not been released can be disputed.", 409)

    escrow_amount = int(sr.get("escrow_amount_minor") or sr.get("price_minor") or 0)
    if not escrow_amount and sr.get("service_offering_id"):
        offering = get_collection(Collections.SERVICE_OFFERINGS).find_one(
            {"_id": ObjectId(str(sr["service_offering_id"]))}, {"price_minor": 1}
        ) or {}
        escrow_amount = int(offering.get("price_minor") or 0)
    required_lock = int(sr.get("escrow_lawyer_locked_minor") or 0)
    if required_lock <= 0 and escrow_amount > 0 and sr.get("lawyer_id"):
        required_lock = _lawyer_share_minor(sr["lawyer_id"], escrow_amount)
    if required_lock <= 0 or _request_locked_minor(sr.get("lawyer_id"), q_id) < required_lock:
        return error("This retainer needs funds reconciliation before a dispute can be opened.", 409)

    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return error("JSON body required.", 400)
    reason = str(body.get("reason") or "").strip()
    evidence_urls = body.get("evidence_urls", [])
    if len(reason) < 10 or len(reason) > 2000:
        return error("Provide a dispute reason between 10 and 2000 characters.", 400)
    if not isinstance(evidence_urls, list) or len(evidence_urls) > 10 or any(not isinstance(item, str) or len(item) > 2000 for item in evidence_urls):
        return error("Evidence must be a list of up to 10 links.", 400)
    if any(urlsplit(item).scheme != "https" or not urlsplit(item).netloc for item in evidence_urls):
        return error("Evidence links must use HTTPS and include a host.", 400)

    now = datetime.now(timezone.utc)
    dispute_claim = sr_col.update_one(
        {"_id": q_id, "escrow_status": {"$in": ["held", "awaiting_review"]}},
        {
            "$set": {
                "status": "disputed",
                "escrow_status": "disputed",
                "disputed_at": now,
                "disputed_by": ObjectId(g.current_user["id"]),
                "dispute_reason": reason,
                "dispute_evidence_urls": evidence_urls,
                "updated_at": now,
            }
        }
    )
    if dispute_claim.modified_count != 1:
        return error("Escrow changed while the dispute was being opened. Refresh and try again.", 409)

    write_audit(
        module="escrow", action="dispute_opened", entity_type="service_request", entity_id=q_id,
        before_state={"escrow_status": sr.get("escrow_status")},
        after_state={"escrow_status": "disputed", "reason": reason, "evidence_count": len(evidence_urls)},
        actor_id=ObjectId(g.current_user["id"]),
    )

    log.info(f"Dispute lodged on Service Request {service_request_id} by {g.current_user['id']}")

    return success({
        "message": "Dispute lodged successfully. Escrow funds locked pending arbitration.",
        "escrow_status": "disputed",
        "status": "disputed",
        "disputed_at": now.isoformat(),
    })


@bp.post("/escrow/<service_request_id>/arbitrate")
@require_authentication
def arbitrate_escrow(service_request_id):
    """
    An authorized administrator or finance officer records a reasoned allocation.
    Refund allocations are credited to the client's platform wallet.
    """
    user_roles = g.current_user.get("roles") or []
    if "admin" not in user_roles and "finance" not in user_roles:
        return error("Only compliance admins or finance officers may arbitrate disputes.", 403)

    sr_col = get_collection(Collections.SERVICE_REQUESTS)
    try:
        q_id = ObjectId(service_request_id) if not isinstance(service_request_id, ObjectId) else service_request_id
    except Exception:
        return error("Invalid service request ID format", 400)

    sr = sr_col.find_one({"_id": q_id})
    if not sr:
        return error("Service request not found", 404)

    admin_id = str(g.current_user["id"])
    if admin_id in {str(sr.get("customer_id") or ""), str(sr.get("lawyer_id") or "")}:
        return error("A party to the engagement cannot arbitrate its escrow dispute.", 403)

    if sr.get("escrow_status") != "disputed":
        return error("Only disputed escrow can be arbitrated.", 409)

    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return error("JSON body required.", 400)
    decision = str(body.get("decision", "")).lower()
    ruling_notes = str(body.get("ruling_notes", "")).strip()
    if decision not in {"release", "refund", "split"}:
        return error("Decision must be release, refund, or split.", 400)
    if len(ruling_notes) < 10 or len(ruling_notes) > 2000:
        return error("A reasoned ruling between 10 and 2000 characters is required.", 400)

    if decision == "split":
        try:
            split_pct_value = float(body.get("lawyer_split_pct"))
        except (TypeError, ValueError):
            return error("lawyer_split_pct must be between 0 and 100.", 400)
        if not 0 <= split_pct_value <= 100:
            return error("lawyer_split_pct must be between 0 and 100.", 400)
    else:
        split_pct_value = 100 if decision in {"release", "refund"} else 0

    amount_minor = int(sr.get("escrow_amount_minor") or sr.get("price_minor") or 0)
    if not amount_minor:
        pay = get_collection(Collections.PAYMENTS).find_one({"service_request_id": str(q_id), "status": "success"})
        try:
            amount_minor = int(round(float((pay or {}).get("amount") or 0) * 100))
        except (TypeError, ValueError):
            amount_minor = 0
    lawyer_id = sr.get("lawyer_id")
    customer_id = sr.get("customer_id")
    if amount_minor <= 0 or not lawyer_id or not customer_id:
        return error("Escrow amount or party account is missing. Contact an administrator.", 409)

    lawyer_share_minor = int(sr.get("escrow_lawyer_locked_minor") or 0)
    if lawyer_share_minor <= 0:
        lawyer_share_minor = _lawyer_share_minor(lawyer_id, amount_minor)
    if _request_locked_minor(lawyer_id, q_id) < lawyer_share_minor:
        return error("Held funds do not match this request. Reconcile before issuing a ruling.", 409)

    if decision == "release":
        lawyer_payout_minor, client_refund_minor = lawyer_share_minor, 0
    elif decision == "refund":
        lawyer_payout_minor, client_refund_minor = 0, amount_minor
    else:
        lawyer_payout_minor = int(round(lawyer_share_minor * split_pct_value / 100))
        client_refund_minor = amount_minor - lawyer_payout_minor

    payment_record = get_collection(Collections.PAYMENTS).find_one(
        {"service_request_id": str(q_id), "status": "success"}
    )
    paid_minor = amount_minor
    prior_refund_minor = 0
    if payment_record:
        try:
            paid_minor = int(payment_record.get("amount_minor") or round(float(payment_record.get("amount") or 0) * 100))
            prior_refund_minor = int(payment_record.get("refunded_minor") or 0)
        except (TypeError, ValueError):
            return error("Payment amount needs reconciliation before a ruling.", 409)
        if prior_refund_minor + client_refund_minor > paid_minor:
            return error("The ruling would exceed the remaining refundable payment amount.", 409)

    claimed = sr_col.update_one(
        {"_id": q_id, "escrow_status": "disputed"},
        {"$set": {"escrow_status": "arbitration_processing", "arbitration_started_at": datetime.now(timezone.utc)}},
    )
    if claimed.modified_count != 1:
        return error("This dispute is already being processed. Refresh the case.", 409)

    now = datetime.now(timezone.utc)
    try:
        from services.wallet_service import release_escrow_funds, refund_escrow_funds, admin_adjust_wallet
        if lawyer_payout_minor > 0:
            release_escrow_funds(
                lawyer_id=str(lawyer_id), amount_minor=lawyer_payout_minor,
                service_request_id=q_id, released_by=ObjectId(g.current_user["id"]),
                description=f"Arbitration ruling: {decision} ({ruling_notes})",
            )
        if lawyer_share_minor - lawyer_payout_minor > 0:
            refund_escrow_funds(
                lawyer_id=str(lawyer_id), amount_minor=lawyer_share_minor - lawyer_payout_minor,
                service_request_id=q_id, performed_by=ObjectId(g.current_user["id"]),
                reason=f"Arbitration allocation: {ruling_notes}",
            )
        if client_refund_minor > 0:
            admin_adjust_wallet(
                user_id=str(customer_id), amount_minor=client_refund_minor,
                reason=f"Escrow dispute {decision} allocation for request {service_request_id}: {ruling_notes}",
                actor_id=g.current_user["id"],
            )
            if payment_record:
                refunded_total = prior_refund_minor + client_refund_minor
                payment_updates = {
                    "refunded_minor": refunded_total,
                    "refund_status": "refunded" if refunded_total >= paid_minor else "partially_refunded",
                    "refund_destination": "platform_wallet",
                    "last_refunded_at": now,
                }
                if refunded_total >= paid_minor:
                    payment_updates["status"] = "refunded"
                get_collection(Collections.PAYMENTS).update_one(
                    {"_id": payment_record["_id"]}, {"$set": payment_updates}
                )
                if payment_record.get("invoice_id"):
                    invoice_col = get_collection(Collections.INVOICES)
                    if refunded_total >= paid_minor:
                        invoice_col.update_one(
                            {"_id": payment_record["invoice_id"]},
                            {"$set": {"status": "refunded", "refunded_minor": refunded_total,
                                      "refund_status": "refunded", "updated_at": now}},
                        )
                    else:
                        invoice_col.update_one(
                            {"_id": payment_record["invoice_id"]},
                            {"$set": {"refunded_minor": refunded_total,
                                      "refund_status": "partially_refunded", "updated_at": now}},
                        )
    except Exception:
        log.exception("Escrow arbitration requires manual reconciliation: %s", service_request_id)
        return error("Ruling is under reconciliation. Do not retry; contact an administrator.", 503)

    if decision == "release":
        new_status, new_escrow = "completed", "released"
    elif decision == "refund":
        new_status, new_escrow = "cancelled", "refunded"
    else:
        new_status, new_escrow = "completed", "partially_released"

    finalized = sr_col.update_one(
        {"_id": q_id, "escrow_status": "arbitration_processing"},
        {
            "$set": {
                "status": new_status,
                "escrow_status": new_escrow,
                "arbitrated_at": now,
                "arbitrated_by": ObjectId(g.current_user["id"]),
                "arbitration_decision": decision,
                "arbitration_ruling": ruling_notes,
                "escrow_refund_minor": client_refund_minor,
                "escrow_refund_destination": "platform_wallet" if client_refund_minor > 0 else None,
                "updated_at": now,
            }
        }
    )
    if finalized.modified_count != 1:
        return error("Wallet allocation completed but the dispute needs administrator reconciliation.", 503)

    write_audit(
        module="escrow", action="dispute_arbitrated", entity_type="service_request", entity_id=q_id,
        before_state={"escrow_status": "disputed"},
        after_state={"escrow_status": new_escrow, "decision": decision, "ruling": ruling_notes},
        actor_id=ObjectId(g.current_user["id"]),
    )

    return success({
        "message": f"Arbitration ruling executed successfully: {decision}.",
        "escrow_status": new_escrow,
        "service_status": new_status,
        "arbitration_decision": decision,
        "client_refund_minor": client_refund_minor,
        "refund_destination": "platform_wallet" if client_refund_minor > 0 else None,
        "arbitrated_at": now.isoformat(),
    })



@bp.get("")
@require_authentication
def list_payments():
    """List payments. Admins see all; customers/lawyers see payments they sent or received."""
    user_id = g.current_user["id"]
    roles = g.current_user.get("roles", [])

    page = max(1, int(request.args.get("page", 1)))
    page_size = min(100, max(1, int(request.args.get("page_size", 50))))
    status_filter = request.args.get("status")
    skip = (page - 1) * page_size

    q = {}
    if "admin" not in roles and "finance" not in roles:
        uid_ors = [{"user_id": user_id}, {"lawyer_id": user_id}]
        if ObjectId.is_valid(user_id):
            uid_ors.append({"payer_id": ObjectId(user_id)})
        q["$or"] = uid_ors
    if status_filter:
        q["status"] = status_filter

    col = get_collection(Collections.PAYMENTS)
    total = col.count_documents(q)
    items = list(col.find(q).sort("created_at", -1).skip(skip).limit(page_size))

    for p in items:
        p["_id"] = str(p["_id"])
        if p.get("invoice_id") is not None:
            p["invoice_id"] = str(p["invoice_id"])
        if p.get("payer_id") is not None:
            p["payer_id"] = str(p["payer_id"])
        # Serialise datetime fields
        for field in ("created_at", "updated_at", "paid_at"):
            if field in p and hasattr(p[field], "isoformat"):
                p[field] = p[field].isoformat()

    return success({
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, (total + page_size - 1) // page_size),
    })


@bp.get("/refunds")
@require_authentication
def list_refunds():
    """List refund requests (all for admin/finance; own for customers/lawyers)."""
    user_id = g.current_user["id"]
    roles = g.current_user.get("roles", [])
    ref_col = get_collection(Collections.REFUNDS)
    pay_col = get_collection(Collections.PAYMENTS)

    q = {}
    if "admin" not in roles and "finance" not in roles:
        q["authorized_by"] = ObjectId(user_id) if ObjectId.is_valid(user_id) else user_id

    items = list(ref_col.find(q).sort("created_at", -1).limit(100))
    p_ids = [r["payment_id"] for r in items if r.get("payment_id")]
    p_map = {
        str(p["_id"]): p
        for p in pay_col.find({"_id": {"$in": p_ids}}, {"payment_reference": 1, "amount": 1, "amount_minor": 1, "currency": 1})
    } if p_ids else {}

    for r in items:
        pid_str = str(r.get("payment_id")) if r.get("payment_id") else None
        p = p_map.get(pid_str, {})
        r["_id"] = str(r["_id"])
        if pid_str:
            r["payment_id"] = pid_str
        if r.get("authorized_by") is not None:
            r["authorized_by"] = str(r["authorized_by"])
        r["payment_reference"] = p.get("payment_reference")
        r["currency"] = p.get("currency", "ETB")
        for field in ("created_at", "processed_at"):
            if field in r and hasattr(r[field], "isoformat"):
                r[field] = r[field].isoformat()

    return success(items)


@bp.post("/refunds")
@require_authentication
def create_refund_request():
    from services import refund_service

    body = request.get_json(silent=True) or {}
    payment_id = body.get("payment_id")
    amount_minor = int(body.get("amount_minor") or 0)
    reason = (body.get("reason") or "").strip()
    if not payment_id or amount_minor <= 0 or len(reason) < 3:
        return error("payment_id, positive amount_minor, and reason (>=3 chars) are required.", 400)

    r = refund_service.request_refund(
        payment_id=payment_id,
        amount_minor=amount_minor,
        reason=reason,
        actor_id=g.current_user["id"],
    )
    r["_id"] = str(r["_id"])
    r["payment_id"] = str(r["payment_id"])
    r["authorized_by"] = str(r["authorized_by"])
    return success(r, message="Refund requested.")


@bp.post("/refunds/<refund_id>/approve")
@require_permission("refund.approve")
def approve_refund_route(refund_id):
    from services import refund_service

    r = refund_service.approve_refund(refund_id=refund_id, actor_id=g.current_user["id"])
    r["_id"] = str(r["_id"])
    r["payment_id"] = str(r["payment_id"])
    r["authorized_by"] = str(r["authorized_by"])
    return success(r, message="Refund approved and credited to payer wallet.")


@bp.post("/refunds/<refund_id>/reject")
@require_permission("refund.reject")
def reject_refund_route(refund_id):
    from services import refund_service

    body = request.get_json(silent=True) or {}
    reason = (body.get("reason") or "Refund request declined").strip()
    r = refund_service.reject_refund(
        refund_id=refund_id,
        reason=reason,
        actor_id=g.current_user["id"],
    )
    r["_id"] = str(r["_id"])
    r["payment_id"] = str(r["payment_id"])
    r["authorized_by"] = str(r["authorized_by"])
    return success(r, message="Refund rejected.")


@bp.get("/<payment_id>")
@require_authentication
def get_payment(payment_id):
    """Get a single payment by ID."""
    user_id = g.current_user["id"]
    roles = g.current_user.get("roles", [])

    try:
        q_id = ObjectId(payment_id)
    except Exception:
        return error("Invalid payment ID format", 400)

    p = get_collection(Collections.PAYMENTS).find_one({"_id": q_id})
    if not p:
        return error("Payment not found", 404)

    is_party = str(p.get("user_id")) == user_id or str(p.get("lawyer_id")) == user_id or str(p.get("payer_id")) == user_id
    if "admin" not in roles and "finance" not in roles and not is_party:
        return error("Access denied", 403)

    p["_id"] = str(p["_id"])
    if p.get("invoice_id") is not None:
        p["invoice_id"] = str(p["invoice_id"])
    if p.get("payer_id") is not None:
        p["payer_id"] = str(p["payer_id"])
    for field in ("created_at", "updated_at", "paid_at"):
        if field in p and hasattr(p[field], "isoformat"):
            p[field] = p[field].isoformat()

    return success(p)


def _get_addispay_order_uuid(payment_id):
    """Authorize payment access and return the local payment and provider UUID."""
    if not ObjectId.is_valid(payment_id):
        return None, None, error("Invalid payment ID format", 400)
    payment = get_collection(Collections.PAYMENTS).find_one({"_id": ObjectId(payment_id)})
    if not payment:
        return None, None, error("Payment not found", 404)
    user_id = str(g.current_user["id"])
    roles = g.current_user.get("roles", [])
    is_party = any(str(payment.get(key) or "") == user_id for key in ("user_id", "lawyer_id", "payer_id"))
    if not ({"admin", "finance"} & set(roles)) and not is_party:
        return None, None, error("Access denied", 403)
    order_uuid = payment.get("addispay_uuid")
    if payment.get("gateway") != "addispay" or not order_uuid:
        return None, None, error("This payment has no AddisPay order UUID", 400)
    return payment, str(order_uuid), None


def _run_addispay_audited(payment_id, operation, callback, request_summary=None):
    """Run an AddisPay operation and record a local audit outcome, without secrets or PII."""
    from datetime import datetime, timezone
    import uuid

    def record(outcome, result=None, exc=None):
        provider_data = result.get("data") if isinstance(result, dict) else None
        event = {
            "_id": uuid.uuid4().hex,
            "provider": "addispay",
            "payment_id": str(payment_id),
            "operation": operation,
            "outcome": outcome,
            "actor_id": str(g.current_user.get("id") or ""),
            "actor_roles": g.current_user.get("roles", []),
            "request_summary": request_summary or {},
            "provider_status": provider_data.get("status") if isinstance(provider_data, dict) else None,
            "provider_transaction_id": provider_data.get("transaction_id") if isinstance(provider_data, dict) else None,
            "provider_response_code": result.get("status_code") if isinstance(result, dict) else None,
            "error_type": type(exc).__name__ if exc else None,
            "error_code": getattr(exc, "code", None) if exc else None,
            "created_at": datetime.now(timezone.utc),
        }
        try:
            get_collection(Collections.PAYMENT_AUDIT_LOGS).insert_one(event)
        except Exception:
            log.exception("Could not save AddisPay payment event log (%s)", operation)

    try:
        result = callback()
        record("success", result=result)
        write_audit(
            module="payment", action=f"addispay_{operation}_succeeded",
            entity_type="payment", entity_id=payment_id,
            after_state={"provider": "addispay", "outcome": "success"},
        )
        return result
    except Exception as exc:
        record("failed", exc=exc)
        write_audit(
            module="payment", action=f"addispay_{operation}_failed",
            entity_type="payment", entity_id=payment_id,
            after_state={"provider": "addispay", "outcome": "failed", "error_type": type(exc).__name__},
        )
        raise


@bp.get("/<payment_id>/addispay/details")
@require_authentication
def addispay_order_details(payment_id):
    _, order_uuid, denied = _get_addispay_order_uuid(payment_id)
    if denied:
        return denied
    result = _run_addispay_audited(payment_id, "details", lambda: addispay.get_order_details(order_uuid))
    return success(result)


@bp.get("/<payment_id>/addispay/status")
@require_authentication
def addispay_payment_status(payment_id):
    payment, order_uuid, denied = _get_addispay_order_uuid(payment_id)
    if denied:
        return denied
    result = _run_addispay_audited(payment_id, "status_check", lambda: addispay.get_order_status(order_uuid))
    provider_data = result.get("data") if isinstance(result, dict) else None
    if isinstance(provider_data, dict) and (provider_data.get("transaction_id") or provider_data.get("payment_method")):
        fields = {"addispay_status_checked_at": datetime.now(timezone.utc)}
        if provider_data.get("transaction_id"):
            fields["addispay_transaction_id"] = str(provider_data["transaction_id"])
        if provider_data.get("payment_method"):
            fields["payment_provider"] = str(provider_data["payment_method"])
        if provider_data.get("status"):
            fields["addispay_provider_status"] = str(provider_data["status"]).lower()
        get_collection(Collections.PAYMENTS).update_one(
            {"_id": payment["_id"]},
            {"$set": fields}
        )
    return success(result)


@bp.get("/<payment_id>/addispay/receipt")
@require_authentication
def addispay_receipt(payment_id):
    _, order_uuid, denied = _get_addispay_order_uuid(payment_id)
    if denied:
        return denied
    result = _run_addispay_audited(payment_id, "receipt", lambda: addispay.get_receipt(order_uuid))
    return success(result)


@bp.post("/<payment_id>/addispay/refund")
@require_authentication
def addispay_refund(payment_id):
    roles = set(g.current_user.get("roles") or [])
    if not roles.intersection({"lawyer", "admin", "finance"}):
        return error("Only lawyers, administrators, or finance staff can submit AddisPay refunds", 403)
    payment, _, denied = _get_addispay_order_uuid(payment_id)
    if denied:
        return denied
    if payment.get("status") != "success":
        return error("Only successful payments can be refunded through AddisPay", 409)
    body = request.get_json(silent=True) or {}
    reason = str(body.get("reason") or "").strip()
    try:
        amount_minor = int(body.get("amount_minor") or 0)
    except (TypeError, ValueError):
        return error("amount_minor must be a positive integer", 400)
    transaction_id = payment.get("addispay_transaction_id") or payment.get("gateway_txn_id")
    total_minor = int(payment.get("amount_minor") or round(float(payment.get("amount") or 0) * 100))
    if not transaction_id:
        return error("Payment has no AddisPay transaction ID for refund", 400)
    if amount_minor <= 0 or amount_minor > total_minor or len(reason) < 3 or len(reason) > 250:
        return error("A valid amount_minor and reason (3–250 characters) are required", 400)
    provider_method = str(payment.get("payment_provider") or payment.get("method") or (payment.get("gateway_response") or {}).get("selected_bank") or "").lower().replace("_", "").replace("-", "")
    if provider_method and provider_method not in {"telebirr", "cbebirr", "mpesa"}:
        return error("AddisPay refunds are supported only for Telebirr, CBE Birr, and M-Pesa payments", 400)
    result = _run_addispay_audited(
        payment_id, "refund",
        lambda: addispay.refund(transaction_id=str(transaction_id), amount=amount_minor / 100, reason=reason),
        request_summary={"transaction_id": str(transaction_id), "amount_minor": amount_minor, "reason": reason},
    )
    return success(result, message="AddisPay refund submitted.")


@bp.post("/<payment_id>/addispay/reversal")
@require_authentication
def addispay_reversal(payment_id):
    roles = set(g.current_user.get("roles") or [])
    if not roles.intersection({"lawyer", "admin", "finance"}):
        return error("Only lawyers, administrators, or finance staff can submit AddisPay reversals", 403)
    payment, _, denied = _get_addispay_order_uuid(payment_id)
    if denied:
        return denied
    if payment.get("status") != "success":
        return error("Only successful payments can be reversed through AddisPay", 409)
    body = request.get_json(silent=True) or {}
    reason = str(body.get("reason") or "").strip()
    transaction_id = payment.get("addispay_transaction_id") or payment.get("gateway_txn_id")
    if not transaction_id:
        return error("Payment has no AddisPay transaction ID for reversal", 400)
    if len(reason) < 3 or len(reason) > 250:
        return error("A reason of 3–250 characters is required", 400)
    provider_method = str(payment.get("payment_provider") or payment.get("method") or (payment.get("gateway_response") or {}).get("selected_bank") or "").lower().replace("_", "").replace("-", "")
    if provider_method and provider_method not in {"telebirr", "cbebirr", "mpesa"}:
        return error("AddisPay reversals are supported only for Telebirr, CBE Birr, and M-Pesa payments", 400)
    result = _run_addispay_audited(
        payment_id, "reversal",
        lambda: addispay.reverse(transaction_id=str(transaction_id), reason=reason),
        request_summary={"transaction_id": str(transaction_id), "reason": reason},
    )
    return success(result, message="AddisPay reversal submitted.")


@bp.get("/admin/audit-logs")
@require_permission("payment.read")
def get_audit_logs():
    logs = list(get_collection(Collections.PAYMENT_AUDIT_LOGS).find().sort("timestamp", -1).limit(50))
    for l in logs:
        l["_id"] = str(l["_id"])
    return success(logs)


@bp.get("/<payment_id>/addispay/events")
@require_authentication
def get_addispay_payment_events(payment_id):
    roles = set(g.current_user.get("roles") or [])
    if not roles.intersection({"admin", "finance"}):
        return error("Only administrators and finance staff can view payment event logs", 403)
    payment, _, denied = _get_addispay_order_uuid(payment_id)
    if denied:
        return denied
    events = list(get_collection(Collections.PAYMENT_AUDIT_LOGS).find(
        {"payment_id": str(payment["_id"]), "provider": "addispay"},
        {"_id": 1, "operation": 1, "outcome": 1, "actor_id": 1, "actor_roles": 1,
         "request_summary": 1, "provider_status": 1, "provider_transaction_id": 1,
         "provider_response_code": 1, "error_type": 1, "error_code": 1, "created_at": 1},
    ).sort("created_at", -1).limit(100))
    for event in events:
        event["_id"] = str(event["_id"])
        if hasattr(event.get("created_at"), "isoformat"):
            event["created_at"] = event["created_at"].isoformat()
    status_events = []
    for index, entry in enumerate(payment.get("status_history") or []):
        at = entry.get("at")
        status_events.append({
            "_id": f"status-{payment_id}-{index}", "operation": "payment_status",
            "outcome": entry.get("status", "unknown"), "actor_id": entry.get("actor_id"),
            "actor_roles": [], "provider_status": entry.get("status"),
            "created_at": at.isoformat() if hasattr(at, "isoformat") else at,
        })
    combined = events + status_events
    combined.sort(key=lambda item: str(item.get("created_at") or ""), reverse=True)
    return success(combined[:150])


