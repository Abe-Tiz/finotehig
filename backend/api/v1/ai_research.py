# from flask import Blueprint, g, request
# from core.ai_gate import ai_module
# from core.exceptions import NotFoundError, ValidationError
# from core.permissions import require_permission
# from core.response import success
# from services.ai.audit import record as audit
# from services.ai.research_service import get_proclamation, search

# bp = Blueprint("ai_research", __name__)


# @bp.post("/ai/research/search")
# @require_permission("ai.read")
# @ai_module("research")
# def search_law():
#     body = request.get_json(silent=True) or {}
#     q = (body.get("query") or "").strip()
#     if not q:
#         raise ValidationError("'query' is required.")
#     cfg = g.ai_config
#     results = search(
#         q,
#         max_results=cfg.get("max_results", 10),
#         source_types=cfg.get("enabled_sources"),
#     )
#     audit(user=g.current_user, module_key="research", question=q,
#           sources_used=[f"proclamation:{r['source_id']}" for r in results],
#           answer_source="public_law")
#     return success({
#         "query": q,
#         "results": results,
#         "recent_banner": cfg.get("include_recent_banner", True),
#     })


# @bp.get("/ai/research/proclamation/<source_id>")
# @require_permission("ai.read")
# @ai_module("research")
# def proclamation_detail(source_id):
#     row = get_proclamation(source_id)
#     if not row:
#         raise NotFoundError("Proclamation not found.")
#     return success(row)




from flask import Blueprint, g, request
from datetime import datetime, timezone
from bson import ObjectId

from core.ai_gate import ai_module
from core.exceptions import NotFoundError, ValidationError
from core.permissions import require_permission
from core.response import success
from services.ai.audit import record as audit
from services.ai.research_service import get_proclamation, search
from core.collections import Collections
from core.database import get_collection

bp = Blueprint("ai_research", __name__)


@bp.post("/ai/research/search")
@require_permission("ai.read")
@ai_module("research")
def search_law():
    body = request.get_json(silent=True) or {}
    q = (body.get("query") or "").strip()
    if not q:
        raise ValidationError("'query' is required.")
    
    cfg = g.ai_config
    results = search(
        q,
        max_results=cfg.get("max_results", 10),
        source_types=cfg.get("enabled_sources"),
    )
    
    # ✅ SAVE TO SEARCH HISTORY
    if results:
        try:
            get_collection(Collections.SEARCH_HISTORY).insert_one({
                "user_id": ObjectId(g.current_user["id"]),
                "query": q,
                "result_count": len(results),
                "created_at": datetime.now(timezone.utc)
            })
        except Exception as e:
            # Don't crash the search if history fails
            pass

    audit(
        user=g.current_user, 
        module_key="research", 
        question=q,
        sources_used=[f"proclamation:{r.get('source_id')}" for r in results],
        answer_source="public_law"
    )
    
    return success({
        "query": q,
        "results": results,
        "recent_banner": cfg.get("include_recent_banner", True),
    })


@bp.get("/ai/research/history")
@require_permission("ai.read")
def get_search_history():
    """Fetch the last 10 searches for the current user."""
    history = list(
        get_collection(Collections.SEARCH_HISTORY)
        .find({"user_id": ObjectId(g.current_user["id"])})
        .sort("created_at", -1)
        .limit(10)
    )
    
    out = []
    for h in history:
        out.append({
            "id": str(h["_id"]),
            "query": h["query"],
            "result_count": h.get("result_count", 0),
            "created_at": h["created_at"].isoformat() if isinstance(h["created_at"], datetime) else h["created_at"]
        })
    return success(out)


@bp.delete("/ai/research/history")
@require_permission("ai.read")
def clear_search_history():
    """Delete all search history for the current user."""
    get_collection(Collections.SEARCH_HISTORY).delete_many({"user_id": ObjectId(g.current_user["id"])})
    return success({"cleared": True})


@bp.get("/ai/research/proclamation/<source_id>")
@require_permission("ai.read")
@ai_module("research")
def proclamation_detail(source_id):
    row = get_proclamation(source_id)
    if not row:
        raise NotFoundError("Proclamation not found.")
    return success(row)