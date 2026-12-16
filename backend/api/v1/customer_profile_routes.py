from flask import Blueprint, g, request
from core.permissions import require_authentication
from core.response import success
from services.customer_service import get_my_customer_profile, update_my_customer_profile

bp = Blueprint("customer_profile", __name__)


@bp.get("")
@require_authentication
def get_profile():
    profile = get_my_customer_profile(g.current_user["id"])
    return success(profile)


@bp.put("")
@require_authentication
def update_profile():
    data = request.get_json(silent=True) or {}
    updated_profile = update_my_customer_profile(g.current_user["id"], data)
    return success(updated_profile)
