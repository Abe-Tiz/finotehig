from flask import Blueprint, g, request
from bson import ObjectId
from core.ai_gate import ai_module
from core.collections import Collections
from core.database import get_collection
from core.exceptions import NotFoundError, PermissionDeniedError, ValidationError
from core.permissions import require_permission
from core.response import success
from services.ai.audit import record as audit
from services.ai.translation_service import translate
from services.rag.ingestion_service import extract_text_from_file

bp = Blueprint("ai_translation", __name__)


@bp.post("/ai/translate")
@require_permission("ai.read")
@ai_module("translation")
def translate_endpoint():
    body = request.get_json(silent=True) or {}
    target = (body.get("target_lang") or "").lower()
    if target not in ("en", "am"):
        raise ValidationError("target_lang must be 'en' or 'am'.")

    cfg = g.ai_config
    if [str(target), "?"] not in [[a, b] for a, b in cfg.get("language_pairs", [])] \
            and target not in [p[0] for p in cfg.get("language_pairs", [])]:
        # simple check: target must appear in any pair
        allowed_targets = {p[1] for p in cfg.get("language_pairs", [])}
        if target not in allowed_targets:
            raise ValidationError(f"Target language '{target}' not allowed.")

    text = None
    doc_id = body.get("document_id")
    if doc_id:
        doc = get_collection(Collections.DOCUMENTS).find_one({"_id": ObjectId(doc_id)})
        if not doc:
            raise NotFoundError("Document not found.")
        uid = str(g.current_user["id"])
        if "admin" not in g.current_user.get("roles", []) \
                and str(doc.get("owner_id")) != uid:
            raise PermissionDeniedError("Access denied.")
        text = extract_text_from_file(
            doc["storage_url"],
            nonce_b64=doc.get("encryption_nonce"),
            checksum=doc.get("checksum"),
            file_type=doc["file_type"],
        )
    else:
        text = (body.get("text") or "").strip()
        if not text:
            raise ValidationError("Provide document_id or text.")

    out = translate(text, target_lang=target,
                    formality=cfg.get("formality", "formal"))
    audit(user=g.current_user, module_key="translation",
          sources_used=[f"document:{doc_id}"] if doc_id else [],
          answer_source="generated")
    return success({"target_lang": target, "translation": out})