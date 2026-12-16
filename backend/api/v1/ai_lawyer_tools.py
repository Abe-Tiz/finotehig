from flask import Blueprint, g, request
from bson import ObjectId
from core.ai_gate import ai_module
from core.collections import Collections
from core.database import get_collection
from core.exceptions import NotFoundError, PermissionDeniedError, ValidationError
from core.permissions import require_permission
from core.response import success
from services.ai.audit import record as audit
from services.ai.contract_review_service import review
from services.ai.doc_compare_service import compare
from services.ai.intake_screening_service import screen
from services.rag.ingestion_service import extract_text_from_file

bp = Blueprint("ai_lawyer_tools", __name__)


def _load_doc_text(doc_id, user):
    doc = get_collection(Collections.DOCUMENTS).find_one({"_id": ObjectId(doc_id)})
    if not doc:
        raise NotFoundError("Document not found.")
    if "admin" not in user.get("roles", []) and str(doc.get("owner_id")) != str(user["id"]):
        raise PermissionDeniedError("Access denied.")
    return extract_text_from_file(
        doc["storage_url"],
        nonce_b64=doc.get("encryption_nonce"),
        checksum=doc.get("checksum"),
        file_type=doc["file_type"],
    )


@bp.post("/ai/documents/<document_id>/contract-review")
@require_permission("ai.analyze")
@ai_module("contract_review")
def contract_review_endpoint(document_id):
    text = _load_doc_text(document_id, g.current_user)
    cfg = g.ai_config
    result = review(text, allow_redline=cfg.get("allow_redline_generation", True))
    audit(user=g.current_user, module_key="contract_review",
          sources_used=[f"document:{document_id}"], answer_source="documents")
    return success(result)


@bp.post("/ai/documents/compare")
@require_permission("ai.read")
@ai_module("doc_compare")
def compare_endpoint():
    body = request.get_json(silent=True) or {}
    a, b = body.get("document_a"), body.get("document_b")
    if not a or not b:
        raise ValidationError("document_a and document_b required.")
    ta = _load_doc_text(a, g.current_user)
    tb = _load_doc_text(b, g.current_user)
    cfg = g.ai_config
    result = compare(ta, tb, granularity=cfg.get("diff_granularity", "clause"))
    audit(user=g.current_user, module_key="doc_compare",
          sources_used=[f"document:{a}", f"document:{b}"], answer_source="documents")
    return success(result)


@bp.post("/ai/requests/<request_id>/screen")
@require_permission("ai.verify")
@ai_module("intake_screening")
def screen_endpoint(request_id):
    req = get_collection(Collections.SERVICE_REQUESTS).find_one(
        {"_id": ObjectId(request_id)}
    )
    if not req:
        raise NotFoundError("Request not found.")
    if "admin" not in g.current_user.get("roles", []) \
            and str(req.get("lawyer_id")) != str(g.current_user["id"]):
        raise PermissionDeniedError("Access denied.")

    lp = get_collection(Collections.LAWYER_PROFILES).find_one(
        {"user_id": g.current_user["id"]}, {"specialties": 1}
    ) or {}
    result = screen(req, lp.get("specialties") or [])
    audit(user=g.current_user, module_key="intake_screening",
          sources_used=[f"request:{request_id}"], answer_source="generated")
    return success(result)



@bp.post("/ai/requests/<request_id>/screen")
@require_permission("ai.verify")
@ai_module("intake_screening")
def screen_intake_endpoint(request_id):
    """Analyze an incoming service request for fit and urgency."""
    try:
        oid = ObjectId(request_id)
    except (InvalidId, TypeError):
        # ✅ Catch invalid IDs and return a clean 400 error
        raise ValidationError("Invalid Request ID format. Please provide a valid 24-character ID.")

    req = get_collection(Collections.SERVICE_REQUESTS).find_one({"_id": oid})
    if not req:
        raise NotFoundError("Service request not found.")

    if "admin" not in g.current_user.get("roles", []) \
            and str(req.get("lawyer_id")) != str(g.current_user["id"]):
        raise PermissionDeniedError("Access denied.")

    profile = get_collection(Collections.LAWYER_PROFILES).find_one(
        {"user_id": ObjectId(g.current_user["id"])}, 
        {"specialties": 1}
    ) or {}
    specialties = profile.get("specialties") or []

    result = screen(req, specialties)

    audit(
        user=g.current_user, 
        module_key="intake_screening",
        sources_used=[f"request:{request_id}"], 
        answer_source="generated"
    )
    
    return success(result)