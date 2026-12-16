"""AI routes — SRS §3.20 (FR-154 → FR-158) via Gemini."""

import os
from flask import Blueprint, g, request

from core.exceptions import NotFoundError, PermissionDeniedError, ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success, error
from core.ai_gate import ai_module  # ✅ ADDED: AI Gate for config & rate limits
from services.ai.audit import record as audit  # ✅ ADDED: Audit logger

from models.ai_document_analysis import (
    find_analysis_by_document, mark_rejected, mark_verified, list_analyses_for_owner,
)
from models.ai_embedding import count_by_source
from models.ai_draft import find_draft, list_drafts, set_draft_status
from models.ai_case_summary import find_summary, mark_summary_verified, list_summaries_for_owner
from models.document import find_document
from services.rag.document_analysis_service import analyze_document
from services.ai_draft_service import build_draft
from services.rag.pipeline import ask
from services.rag.timeline_service import summarize_case
from schemas.ai_schema import DraftCreateSchema

bp = Blueprint("ai", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


# ✅ ADDED: Helper to search user + org + system documents
def _resolve_owner_scope(user: dict) -> list[str]:
    ids = {str(user["id"])}
    if user.get("org_id"):
        ids.add(str(user["org_id"]))
    for o in user.get("org_ids") or []:
        ids.add(str(o))
    if os.getenv("SYSTEM_OWNER_ID"):
        ids.add(os.getenv("SYSTEM_OWNER_ID"))
    if "admin" in (user.get("roles") or []):
        ids.add("*")
    return list(ids)


# ==================================================================
# FR-156 — Ask
# ==================================================================
@bp.post("/ask")
@require_permission("ai.ask")
@ai_module("ask")  # ✅ ADDED: Gate
def ask_endpoint():
    data = _json()
    question = (data.get("question") or "").strip()
    if not question:
        raise ValidationError("'question' is required.")

    cfg = g.ai_config  # ✅ ADDED: Get config from gate
    
    result = ask(
        user_id=g.current_user["id"],
        question=question,
        source_types=data.get("source_types") or cfg.get("allowed_source_types"),
        owner_ids=_resolve_owner_scope(g.current_user),  # ✅ ADDED: Wider scope
        top_k=min(
            int(data.get("top_k") or cfg.get("default_top_k", 8)),
            cfg.get("max_top_k", 15),
        ),
        model=data.get("model") or cfg.get("model"),
        min_similarity=cfg.get("min_similarity", 0.35),
        include_public_corpus=cfg.get("include_public_corpus", True),
    )

    # ✅ ADDED: Audit logger
    audit(
        user=g.current_user,
        module_key="ask",
        question=question,
        sources_used=[
            f"{c['source_type']}:{c['source_id']}"
            for c in (result.get("citations") or [])
        ],
        answer_source=result.get("answer_source"),
        model=result.get("model"),
        latency_ms=result.get("latency_ms", 0),
        guardrail_triggers=(result.get("guardrails") or {}).get("triggers", []),
    )
    
    return success(result)


# ==================================================================
# FR-154 — Document analysis
# ==================================================================
@bp.post("/documents/<document_id>/analyze")
@require_permission("ai.analyze")
@ai_module("doc_analysis")  # ✅ ADDED: Gate
def analyze_doc(document_id):
    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")
    if "admin" not in _roles() and str(doc["owner_id"]) != str(g.current_user["id"]):
        raise PermissionDeniedError("Access denied.")
    
    result = analyze_document(doc)
    
    # ✅ ADDED: Audit logger
    audit(
        user=g.current_user, 
        module_key="doc_analysis",
        sources_used=[f"document:{document_id}"],
        answer_source="documents", 
        model="gemini"
    )
    return created(result, message="Document analyzed.")


# ==================================================================
# FR-157 — Case summaries
# ==================================================================
@bp.post("/cases/<case_id>/summarize")
@require_permission("ai.analyze")
@ai_module("case_summary")  # ✅ ADDED: Gate
def summarize_case_endpoint(case_id):
    from models.case import find_case
    case = find_case(case_id)
    if not case:
        raise NotFoundError("Case not found.")
    if "admin" not in _roles() and str(case["lawyer_id"]) != str(g.current_user["id"]) \
            and str(case["customer_id"]) != str(g.current_user["id"]):
        raise PermissionDeniedError("Access denied.")

    result = summarize_case(case_id=case_id, actor_id=g.current_user["id"])

    if result.get("error") == "no_content":
        return error(
            code="no_content",
            message=result.get("message", "Case has no material to summarize yet."),
            status=422,
            details={"stats": result.get("stats", {})},
        )

    if result.get("error") == "not_found":
        raise NotFoundError("Case not found.")

    # ✅ ADDED: Audit logger
    audit(
        user=g.current_user, 
        module_key="case_summary",
        sources_used=[f"case:{case_id}"], 
        answer_source="documents"
    )
    return success(result, message="Case summarized.")


# ==================================================================
# Drafts
# ==================================================================
@bp.post("/drafts")
@require_permission("ai.draft")
@ai_module("draft")  # ✅ ADDED: Gate
def create_draft_endpoint():
    data = DraftCreateSchema().load(_json())
    result = build_draft(actor_id=g.current_user["id"], data=data)
    
    # ✅ ADDED: Audit logger
    audit(user=g.current_user, module_key="draft", sources_used=[], answer_source="generated")
    return created(_serialize(result))


# ==================================================================
# Diagnostics & Misc (No Gate needed here)
# ==================================================================
@bp.get("/diagnostics/gemini")
@require_permission("ai.read")
def diag_gemini():
    from services.rag.gemini_client import health
    return success(health())


@bp.post("/diagnostics/warmup")
@require_permission("ai.verify")
def diag_warmup():
    from services.rag.gemini_client import warmup as gem_warmup
    try:
        result = gem_warmup()
        return success(result, message="Gemini warmed up.")
    except Exception as e:
        return success({"warmed": False, "error": str(e)}, message="Warmup failed")


@bp.get("/diagnostics/embedding")
@require_permission("ai.read")
def diag_embedding():
    import os
    from services.rag.embedding_service import get_embedding_dim
    model = os.getenv("GEMINI_EMBED_MODEL", "gemini-embedding-2")
    try:
        dim = get_embedding_dim()
        return success({"model": model, "dim": dim, "ok": True})
    except Exception as e:
        return success({"model": model, "error": str(e), "ok": False})


@bp.get("/analyses")
@require_permission("ai.read")
def list_analyses():
    limit = min(int(request.args.get("limit", 50)), 200)
    status = request.args.get("status", "all")
    query = (request.args.get("q") or "").strip()
    items = list_analyses_for_owner(
        owner_id=g.current_user["id"], limit=limit, status=status, query=query,
    )
    return success(items)


@bp.get("/cases/summaries")
@require_permission("ai.read")
def list_case_summaries():
    limit = min(int(request.args.get("limit", 50)), 200)
    status = request.args.get("status", "all")
    query = (request.args.get("q") or "").strip()
    items = list_summaries_for_owner(
        actor_id=g.current_user["id"], roles=_roles(), limit=limit, status=status, query=query,
    )
    return success(items)


@bp.get("/documents/<document_id>/analysis")
@require_permission("ai.read")
def get_analysis(document_id):
    a = find_analysis_by_document(document_id)
    if not a:
        raise NotFoundError("No analysis yet.")
    a["_id"] = str(a["_id"])
    a["document_id"] = str(a["document_id"])
    if a.get("verified_by"):
        a["verified_by"] = str(a["verified_by"])
    return success(a)


@bp.post("/analysis/<analysis_id>/verify")
@require_permission("ai.verify")
def verify_analysis(analysis_id):
    body = request.get_json(silent=True) or {}
    status = (body.get("status") or "accepted").lower()

    if status == "rejected":
        result = mark_rejected(analysis_id)
        msg = "Analysis marked as rejected."
    else:
        result = mark_verified(analysis_id, verified_by=g.current_user["id"])
        msg = "Analysis marked as human-verified."

    if not result:
        raise NotFoundError("Analysis not found.")
    result["_id"] = str(result["_id"])
    result["document_id"] = str(result["document_id"])
    if result.get("verified_by"):
        result["verified_by"] = str(result["verified_by"])
    return success(result, message=msg)


@bp.post("/analysis/<analysis_id>/reject")
@require_permission("ai.verify")
def reject_analysis(analysis_id):
    result = mark_rejected(analysis_id)
    if not result:
        raise NotFoundError("Analysis not found.")
    return success(result, message="Analysis marked as rejected.")


# @bp.post("/case-summary/<summary_id>/verify")
# @require_permission("ai.verify")
# def verify_case_summary(summary_id):
#     result = mark_summary_verified(
#         summary_id, verified_by=g.current_user["id"], status="accepted",
#     )
#     if not result:
#         raise NotFoundError("Case summary not found.")
#     return success(result, message="Case summary approved.")


# @bp.post("/case-summary/<summary_id>/reject")
# @require_permission("ai.verify")
# def reject_case_summary(summary_id):
#     result = mark_summary_verified(
#         summary_id, verified_by=g.current_user["id"], status="rejected",
#     )
#     if not result:
#         raise NotFoundError("Case summary not found.")
#     return success(result, message="Case summary marked as rejected.")
@bp.post("/case-summary/<summary_id>/verify")
@require_permission("ai.verify")
def verify_case_summary(summary_id):
    # ✅ FIXED: Read the body to see if it's 'accepted' or 'rejected'
    body = request.get_json(silent=True) or {}
    status = (body.get("status") or "accepted").lower()

    result = mark_summary_verified(
        summary_id, 
        verified_by=g.current_user["id"], 
        status=status,
    )
    if not result:
        raise NotFoundError("Case summary not found.")
        
    msg = "Case summary approved." if status == "accepted" else "Case summary rejected."
    return success(result, message=msg)


@bp.post("/case-summary/<summary_id>/reject")
@require_permission("ai.verify")
def reject_case_summary(summary_id):
    # Keep this as a fallback if the frontend calls /reject directly
    result = mark_summary_verified(
        summary_id, verified_by=g.current_user["id"], status="rejected",
    )
    if not result:
        raise NotFoundError("Case summary not found.")
    return success(result, message="Case summary marked as rejected.")

def _serialize(doc):
    if not doc:
        return None
    doc = {**doc}
    doc["_id"] = str(doc["_id"])
    return doc


@bp.get("/drafts")
@require_permission("ai.draft")
def list_my_drafts():
    items = list_drafts(g.current_user["id"])
    out = []
    for it in items:
        it = {**it}
        it["_id"] = str(it["_id"])
        it["user_id"] = str(it.get("lawyer_id") or it.get("user_id") or "")
        out.append(it)
    return success(out)


def _serialize_draft(d):
    if not d:
        return None
    d = {**d}
    if "_id" in d:
        d["_id"] = str(d["_id"])
    for k in ("lawyer_id", "user_id", "reviewed_by"):
        if d.get(k):
            d[k] = str(d[k])
    owner = d.get("lawyer_id") or d.get("user_id")
    if owner:
        d["user_id"] = owner
    return d


@bp.get("/drafts/<draft_id>")
@require_permission("ai.draft")
def get_draft(draft_id):
    d = find_draft(draft_id)
    if not d:
        raise NotFoundError("Draft not found.")
    owner_id = d.get("lawyer_id") or d.get("user_id")
    if "admin" not in _roles() and str(owner_id) != str(g.current_user["id"]):
        raise PermissionDeniedError("You do not have access to this draft.")
    return success(_serialize_draft(d))


@bp.post("/drafts/<draft_id>/status")
@require_permission("ai.draft")
def update_draft_status(draft_id):
    data = _json()
    d = find_draft(draft_id)
    if not d:
        raise NotFoundError("Draft not found.")
    owner_id = d.get("lawyer_id") or d.get("user_id")
    if "admin" not in _roles() and str(owner_id) != str(g.current_user["id"]):
        raise PermissionDeniedError("You do not have access to this draft.")

    updated = set_draft_status(draft_id, data.get("status", "draft"), reviewed_by=g.current_user["id"])
    if not updated:
        raise NotFoundError("Draft not found after update.")
    return success(_serialize_draft(updated))


@bp.get("/cases/<case_id>/summary")
@require_permission("ai.read")
def get_case_summary(case_id):
    s = find_summary(case_id)
    if not s:
        raise NotFoundError("No summary yet.")
    s["_id"] = str(s["_id"])
    s["case_id"] = str(s["case_id"])
    if s.get("verified_by"):
        s["verified_by"] = str(s["verified_by"])
    return success(s)


@bp.get("/index/status")
@require_permission("ai.read")
def index_status():
    st = request.args.get("source_type")
    sid = request.args.get("source_id")
    if not st or not sid:
        raise ValidationError("source_type and source_id required.")
    return success({
        "source_type": st,
        "source_id": sid,
        "chunks": count_by_source(source_type=st, source_id=sid),
    })


@bp.post("/ingest/text")
@require_permission("ai.ingest")
def ingest_raw_text():
    from services.rag.ingestion_service import ingest_text
    data = _json()
    if not data.get("text") or not data.get("source_type") or not data.get("source_id"):
        raise ValidationError("text, source_type, source_id are required.")
    result = ingest_text(
        owner_id=g.current_user["id"],
        source_type=data["source_type"],
        source_id=data["source_id"],
        text=data["text"],
        metadata=data.get("metadata") or {},
    )
    return created(result)



# """AI routes — SRS §3.20 (FR-154 → FR-158) via Gemini."""

# from flask import Blueprint, g, request

# from core.exceptions import NotFoundError, PermissionDeniedError, ValidationError
# from core.permissions import require_authentication, require_permission
# from core.response import created, success
# from models.ai_document_analysis import (
#     find_analysis_by_document, mark_rejected, mark_verified,list_analyses_for_owner,
# )
# from models.ai_embedding import count_by_source
# from models.ai_draft import find_draft, list_drafts, set_draft_status
# from models.ai_case_summary import find_summary,mark_summary_verified
# from models.document import find_document
# from services.rag.document_analysis_service import analyze_document
# from services.ai_draft_service import build_draft
# from services.rag.pipeline import ask
# from services.rag.timeline_service import summarize_case
# from core.response import error, success, created

# bp = Blueprint("ai", __name__)


# def _json() -> dict:
#     b = request.get_json(silent=True)
#     if not isinstance(b, dict):
#         raise ValidationError("JSON body required.")
#     return b


# def _roles() -> list[str]:
#     return g.current_user.get("roles", [])


# # ==================================================================
# # Diagnostics — Gemini
# # ==================================================================
# @bp.get("/diagnostics/gemini")
# @require_permission("ai.read")
# def diag_gemini():
#     from services.rag.gemini_client import health
#     return success(health())


# @bp.post("/diagnostics/warmup")
# @require_permission("ai.verify")
# def diag_warmup():
#     from services.rag.gemini_client import warmup as gem_warmup
#     try:
#         result = gem_warmup()
#         return success(result, message="Gemini warmed up.")
#     except Exception as e:
#         return success({"warmed": False, "error": str(e)}, message="Warmup failed")


# @bp.get("/diagnostics/embedding")
# @require_permission("ai.read")
# def diag_embedding():
#     import os
#     from services.rag.embedding_service import get_embedding_dim
#     model = os.getenv("GEMINI_EMBED_MODEL", "gemini-embedding-2")
#     try:
#         dim = get_embedding_dim()
#         return success({"model": model, "dim": dim, "ok": True})
#     except Exception as e:
#         return success({"model": model, "error": str(e), "ok": False})

# @bp.get("/analyses")
# @require_permission("ai.read")
# def list_analyses():
#     limit = min(int(request.args.get("limit", 50)), 200)
#     status = request.args.get("status", "all")
#     query = (request.args.get("q") or "").strip()

#     items = list_analyses_for_owner(
#         owner_id=g.current_user["id"],
#         limit=limit,
#         status=status,
#         query=query,
#     )
#     return success(items)


# # ──────────────────────────────────────────────────────────────
# # FR-157 — Case summaries list
# # ──────────────────────────────────────────────────────────────
# from models.ai_case_summary import list_summaries_for_owner


# @bp.get("/cases/summaries")
# @require_permission("ai.read")
# def list_case_summaries():
#     limit = min(int(request.args.get("limit", 50)), 200)
#     status = request.args.get("status", "all")
#     query = (request.args.get("q") or "").strip()

#     items = list_summaries_for_owner(
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#         limit=limit,
#         status=status,
#         query=query,
#     )
#     return success(items)


# # ==================================================================
# # FR-154 — Document analysis
# # ==================================================================
# @bp.post("/documents/<document_id>/analyze")
# @require_permission("ai.analyze")
# def analyze_doc(document_id):
#     doc = find_document(document_id)
#     if not doc:
#         raise NotFoundError("Document not found.")
#     if "admin" not in _roles() and str(doc["owner_id"]) != str(g.current_user["id"]):
#         raise PermissionDeniedError("Access denied.")
#     result = analyze_document(doc)
#     return created(result, message="Document analyzed.")


# @bp.get("/documents/<document_id>/analysis")
# @require_permission("ai.read")
# def get_analysis(document_id):
#     a = find_analysis_by_document(document_id)
#     if not a:
#         raise NotFoundError("No analysis yet.")
#     a["_id"] = str(a["_id"])
#     a["document_id"] = str(a["document_id"])
#     if a.get("verified_by"):
#         a["verified_by"] = str(a["verified_by"])
#     return success(a)


# @bp.post("/analysis/<analysis_id>/verify")
# @require_permission("ai.verify")
# def verify_analysis(analysis_id):
#     body = request.get_json(silent=True) or {}
#     status = (body.get("status") or "accepted").lower()

#     if status == "rejected":
#         result = mark_rejected(analysis_id)
#         msg = "Analysis marked as rejected."
#     else:
#         result = mark_verified(analysis_id, verified_by=g.current_user["id"])
#         msg = "Analysis marked as human-verified."

#     if not result:
#         raise NotFoundError("Analysis not found.")
#     result["_id"] = str(result["_id"])
#     result["document_id"] = str(result["document_id"])
#     if result.get("verified_by"):
#         result["verified_by"] = str(result["verified_by"])
#     return success(result, message=msg)


# # ==================================================================
# # FR-156 — Ask
# # ==================================================================
# @bp.post("/ask")
# @require_permission("ai.ask")
# def ask_endpoint():
#     data = _json()
#     question = (data.get("question") or "").strip()
#     if not question:
#         raise ValidationError("'question' is required.")

#     result = ask(
#         user_id=g.current_user["id"],
#         question=question,
#         source_types=data.get("source_types"),
#         owner_ids=[g.current_user["id"]],
#         top_k=int(data.get("top_k", 8)),
#         model=data.get("model"),
#     )
#     return success(result)


# # ── Document analysis: accept / reject ──

# @bp.post("/analysis/<analysis_id>/reject")
# @require_permission("ai.verify")
# def reject_analysis(analysis_id):
#     result = mark_rejected(analysis_id)
#     if not result:
#         raise NotFoundError("Analysis not found.")
#     return success(result, message="Analysis marked as rejected.")


# # ── Case summary: accept / reject ──

# @bp.post("/case-summary/<summary_id>/verify")
# @require_permission("ai.verify")
# def verify_case_summary(summary_id):
#     result = mark_summary_verified(
#         summary_id,
#         verified_by=g.current_user["id"],
#         status="accepted",
#     )
#     if not result:
#         raise NotFoundError("Case summary not found.")
#     return success(result, message="Case summary approved.")


# @bp.post("/case-summary/<summary_id>/reject")
# @require_permission("ai.verify")
# def reject_case_summary(summary_id):
#     result = mark_summary_verified(
#         summary_id,
#         verified_by=g.current_user["id"],
#         status="rejected",
#     )
#     if not result:
#         raise NotFoundError("Case summary not found.")
#     return success(result, message="Case summary marked as rejected.")


# from schemas.ai_schema import DraftCreateSchema
# from services.ai_draft_service import build_draft

# def _serialize(doc):
#     if not doc:
#         return None
#     doc = {**doc}
#     doc["_id"] = str(doc["_id"])
#     return doc


# @bp.post("/drafts")
# @require_permission("ai.draft")
# def create_draft_endpoint():
#     data = DraftCreateSchema().load(_json())
#     result = build_draft(actor_id=g.current_user["id"], data=data)
#     return created(_serialize(result))

# @bp.get("/drafts")
# @require_permission("ai.draft")
# def list_my_drafts():
#     items = list_drafts(g.current_user["id"])
#     out = []
#     for it in items:
#         it = {**it}
#         it["_id"] = str(it["_id"])
#         # normalize owner field — drafts use lawyer_id, legacy uses user_id
#         it["user_id"] = str(it.get("lawyer_id") or it.get("user_id") or "")
#         out.append(it)
#     return success(out)


# def _serialize_draft(d):
#     """Serialize a draft for API output.

#     Coerces ObjectIds to strings and normalizes the owner field so the
#     frontend always sees `user_id` regardless of whether the doc was
#     written with `lawyer_id` (new) or `user_id` (legacy).
#     """
#     if not d:
#         return None
#     d = {**d}

#     # Coerce ObjectIds
#     if "_id" in d:
#         d["_id"] = str(d["_id"])
#     for k in ("lawyer_id", "user_id", "reviewed_by"):
#         if d.get(k):
#             d[k] = str(d[k])

#     # Normalize owner → always expose `user_id`
#     owner = d.get("lawyer_id") or d.get("user_id")
#     if owner:
#         d["user_id"] = owner

#     return d

# @bp.get("/drafts/<draft_id>")
# @require_permission("ai.draft")
# def get_draft(draft_id):
#     d = find_draft(draft_id)
#     if not d:
#         raise NotFoundError("Draft not found.")

#     # Field is `lawyer_id` (from ai_draft_service.py). Fall back to user_id
#     # for legacy docs.
#     owner_id = d.get("lawyer_id") or d.get("user_id")
#     if "admin" not in _roles() and str(owner_id) != str(g.current_user["id"]):
#         raise PermissionDeniedError("You do not have access to this draft.")

#     return success(_serialize_draft(d))


# @bp.post("/drafts/<draft_id>/status")
# @require_permission("ai.draft")
# def update_draft_status(draft_id):
#     data = _json()

#     d = find_draft(draft_id)
#     if not d:
#         raise NotFoundError("Draft not found.")

#     owner_id = d.get("lawyer_id") or d.get("user_id")
#     if "admin" not in _roles() and str(owner_id) != str(g.current_user["id"]):
#         raise PermissionDeniedError("You do not have access to this draft.")

#     updated = set_draft_status(
#         draft_id,
#         data.get("status", "draft"),
#         reviewed_by=g.current_user["id"],
#     )
#     if not updated:
#         raise NotFoundError("Draft not found after update.")

#     return success(_serialize_draft(updated))

# # ==================================================================
# # FR-157 — Case timeline
# # ==================================================================
# @bp.post("/cases/<case_id>/summarize")
# @require_permission("ai.analyze")
# def summarize_case_endpoint(case_id):
#     from models.case import find_case
#     case = find_case(case_id)
#     if not case:
#         raise NotFoundError("Case not found.")
#     if "admin" not in _roles() and str(case["lawyer_id"]) != str(g.current_user["id"]) \
#             and str(case["customer_id"]) != str(g.current_user["id"]):
#         raise PermissionDeniedError("Access denied.")

#     result = summarize_case(
#         case_id=case_id,
#         actor_id=g.current_user["id"],
#         )

#     # Case has no notes/documents/etc. — return 422 with a helpful message
#     if result.get("error") == "no_content":
#         return error(
#             code="no_content",
#             message=result.get(
#                 "message",
#                 "Case has no material to summarize yet. "
#                 "Add notes or upload documents first.",
#             ),
#             status=422,
#             details={"stats": result.get("stats", {})},
#         )

#     if result.get("error") == "not_found":
#         raise NotFoundError("Case not found.")

#     return success(result, message="Case summarized.")


# @bp.get("/cases/<case_id>/summary")
# @require_permission("ai.read")
# def get_case_summary(case_id):
#     s = find_summary(case_id)
#     if not s:
#         raise NotFoundError("No summary yet.")
#     s["_id"] = str(s["_id"])
#     s["case_id"] = str(s["case_id"])
#     if s.get("verified_by"):
#         s["verified_by"] = str(s["verified_by"])
#     return success(s)


# # ==================================================================
# # Index status + raw ingest
# # ==================================================================
# @bp.get("/index/status")
# @require_permission("ai.read")
# def index_status():
#     st = request.args.get("source_type")
#     sid = request.args.get("source_id")
#     if not st or not sid:
#         raise ValidationError("source_type and source_id required.")
#     return success({
#         "source_type": st,
#         "source_id": sid,
#         "chunks": count_by_source(source_type=st, source_id=sid),
#     })


# @bp.post("/ingest/text")
# @require_permission("ai.ingest")
# def ingest_raw_text():
#     from services.rag.ingestion_service import ingest_text
#     data = _json()
#     if not data.get("text") or not data.get("source_type") or not data.get("source_id"):
#         raise ValidationError("text, source_type, source_id are required.")
#     result = ingest_text(
#         owner_id=g.current_user["id"],
#         source_type=data["source_type"],
#         source_id=data["source_id"],
#         text=data["text"],
#         metadata=data.get("metadata") or {},
#     )
#     return created(result)