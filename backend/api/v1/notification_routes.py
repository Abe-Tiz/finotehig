"""
Notification inbox — SRS FR-134, FR-135.
"""

from flask import Blueprint, g, request

from core.permissions import require_authentication
from core.response import success
from services import notification_service

bp = Blueprint("notifications", __name__)


@bp.get("")
@require_authentication
def list_inbox():
    status = request.args.get("status")
    channel = request.args.get("channel")
    unread_only = request.args.get("unread", "").lower() == "true"
    limit = int(request.args.get("limit", 50))
    return success(notification_service.get_inbox(
        user_id=g.current_user["id"],
        status=status,
        channel=channel,
        unread_only=unread_only,
        limit=limit,
    ))


@bp.get("/unread-count")
@require_authentication
def unread_count():
    return success({"unread": notification_service.get_unread_count(g.current_user["id"])})


@bp.post("/<notification_id>/read")
@require_authentication
def read_one(notification_id):
    ok = notification_service.read_one(notification_id, g.current_user["id"])
    return success({"marked": ok})


@bp.post("/read-all")
@require_authentication
def read_all():
    count = notification_service.read_all(g.current_user["id"])
    return success({"marked_read": count})