from flask import Blueprint, g
from bson import ObjectId
from core.ai_gate import ai_module
from core.collections import Collections
from core.database import get_collection
from core.exceptions import NotFoundError, PermissionDeniedError
from core.permissions import require_permission
from core.response import success
from services.ai.audit import record as audit
from services.ai.consultation_service import summarize

bp = Blueprint("ai_consultation", __name__)


@bp.post("/ai/consultations/<consultation_id>/summarize")
@require_permission("ai.read")
@ai_module("consultation_summary")
def summarize_endpoint(consultation_id):
    col = get_collection(Collections.CONSULTATIONS)
    c = col.find_one({"_id": ObjectId(consultation_id)})
    if not c:
        raise NotFoundError("Consultation not found.")
    uid = str(g.current_user["id"])
    if "admin" not in g.current_user.get("roles", []) \
            and str(c.get("lawyer_id")) != uid and str(c.get("customer_id")) != uid:
        raise PermissionDeniedError("Access denied.")

    msgs = list(get_collection(Collections.CONSULTATION_MESSAGES).find(
        {"consultation_id": ObjectId(consultation_id)}
    ).sort("created_at", 1).limit(50))

    cfg = g.ai_config
    result = summarize(c, msgs, include_action_items=cfg.get("include_action_items", True))
    audit(user=g.current_user, module_key="consultation_summary",
          sources_used=[f"consultation:{consultation_id}"],
          answer_source="documents")
    return success(result)