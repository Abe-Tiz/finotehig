"""Loyalty routes — SRS §3.10."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import success,error
from schemas.loyalty_schema import (
    AdminAdjustSchema, RedeemSchema, TierUpsertSchema,
)
from services import loyalty_service

import logging

log = logging.getLogger(__name__)

bp = Blueprint("loyalty", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


@bp.get("/me")
@require_permission("loyalty.read")
def my_profile():
    return success(loyalty_service.get_my_profile(g.current_user["id"]))

@bp.get("/me/dashboard")
@require_permission("loyalty.read")
def my_dashboard():
    # ✅ FIX: Extract role and pass it to the service
    role = g.current_user.get("user_type", "customer")
    return success(loyalty_service.get_dashboard(g.current_user["id"], role))

@bp.get("/me/history")
@require_permission("loyalty.read")
def my_history():
    return success(loyalty_service.get_history(
        g.current_user["id"],
        limit=int(request.args.get("limit", 200)),
    ))


@bp.get("/tiers")
@require_authentication
def tiers():
    return success(loyalty_service.get_tiers())


@bp.post("/redeem")
@require_permission("loyalty.redeem")
def redeem():
    data = RedeemSchema().load(_json())
    return success(loyalty_service.redeem_for_wallet(
        user_id=g.current_user["id"],
        points=data["points"],
        actor_id=g.current_user["id"],
    ))


# ---------- Admin ----------
@bp.post("/admin/adjust")
@require_permission("loyalty.config")
def admin_adjust():
    data = AdminAdjustSchema().load(_json())
    return success(loyalty_service.admin_adjust(
        user_id=data["user_id"], points=data["points"],
        reason=data["reason"], actor_id=g.current_user["id"],
    ))

@bp.post("/admin/tiers")
@require_permission("loyalty.config")
def upsert_tier():
    try:
        data = _json()
        log.info(f"📥 Received tier data: {data}")
        
        # 1. Validate with Marshmallow
        validated_data = TierUpsertSchema().load(data)
        log.info(f"✅ Validated data: {validated_data}")
        
        # 2. Save to DB
        result = loyalty_service.upsert_tier(**validated_data)
        return success(result)
        
    except ValidationError as e:
        # ✅ This will now show the exact validation error (e.g. unknown field)
        log.error(f"❌ Marshmallow Validation Error: {e.messages}")
        return error(code="validation_error", message=str(e.messages), status=400)
    except Exception as e:
        log.error(f"❌ Failed to save tier: {str(e)}", exc_info=True)
        return error(code="internal_error", message=str(e), status=500)


