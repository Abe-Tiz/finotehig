from flask import Blueprint, g
from bson import ObjectId
from core.ai_gate import ai_module
from core.collections import Collections
from core.database import get_collection
from core.exceptions import NotFoundError, PermissionDeniedError
from core.permissions import require_permission
from core.response import success
from models.ai_prediction import find, upsert
from services.ai.audit import record as audit
from services.ai.deadline_service import predict
from services.ai.case_strength_service import assess
from services.ai.research_service import search as law_search
from services.rag.retrieval_service import retrieve

bp = Blueprint("ai_predictive", __name__)


def _load_case(case_id, user):
    case = get_collection(Collections.CASES).find_one({"_id": ObjectId(case_id)})
    if not case:
        raise NotFoundError("Case not found.")
    if "admin" not in user.get("roles", []) \
            and str(case.get("lawyer_id")) != str(user["id"]) \
            and str(case.get("customer_id")) != str(user["id"]):
        raise PermissionDeniedError("Access denied.")
    return case


@bp.post("/ai/cases/<case_id>/predict")
@require_permission("ai.analyze")
@ai_module("deadline_prediction")
def deadline_endpoint(case_id):
    case = _load_case(case_id, g.current_user)
    cfg = g.ai_config
    result = predict(case, confidence_threshold=cfg.get("confidence_threshold", 0.55))
    upsert(case_id, "deadline", result, g.current_user["id"])
    audit(user=g.current_user, module_key="deadline_prediction",
          sources_used=[f"case:{case_id}"], answer_source="documents")
    return success(result)


@bp.get("/ai/cases/<case_id>/predict")
@require_permission("ai.read")
@ai_module("deadline_prediction")
def get_deadline(case_id):
    _load_case(case_id, g.current_user)
    row = find(case_id, "deadline")
    if not row:
        raise NotFoundError("No prediction yet.")
    return success(row)


@bp.post("/ai/cases/<case_id>/strength")
@require_permission("ai.analyze")
@ai_module("case_strength")
def strength_endpoint(case_id):
    case = _load_case(case_id, g.current_user)
    # Build case summary via retrieval
    chunks = retrieve(
        query=case.get("title") or "case summary",
        limit=8,
        source_types=["document", "case"],
        owner_ids=[str(case["lawyer_id"])],
    )
    summary = (
        f"{case.get('title','')} — {case.get('description','')}\n"
        f"Status: {case.get('status','')}"
    )
    doc_snips = [c["text"] for c in chunks if c["source_type"] == "document"]
    laws = law_search(case.get("title") or "", max_results=6)
    law_snips = [l.get("snippet", "") for l in laws]

    result = assess(summary, doc_snips, law_snips)
    upsert(case_id, "case_strength", result, g.current_user["id"])
    audit(user=g.current_user, module_key="case_strength",
          sources_used=[f"case:{case_id}"], answer_source="documents")
    return success(result)


@bp.get("/ai/cases/<case_id>/strength")
@require_permission("ai.read")
@ai_module("case_strength")
def get_strength(case_id):
    _load_case(case_id, g.current_user)
    row = find(case_id, "case_strength")
    if not row:
        raise NotFoundError("No assessment yet.")
    return success(row)