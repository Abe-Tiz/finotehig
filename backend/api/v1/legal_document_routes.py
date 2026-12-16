
import eventlet
from flask import Blueprint, request, g, send_file
from bson import ObjectId
from core.response import success, created
from core.exceptions import ValidationError, PermissionDeniedError
from core.permissions import require_authentication
from services import legal_document_service as svc
from core.logger import get_logger

# ✅ Import the AI Ingestion Service
from services.rag.ingestion_service import ingest_document
from models.ai_embedding import delete_by_source

log = get_logger(__name__)
bp = Blueprint("legal_documents", __name__)

@bp.get("/categories")
@require_authentication
def get_categories():
    return success(svc.list_categories())

@bp.post("/categories")
@require_authentication
def add_category():
    roles = g.current_user.get("roles", [])
    user_type = g.current_user.get("user_type", "")
    if "lawyer" not in roles and "admin" not in roles and user_type not in ("lawyer", "admin"):
        raise PermissionDeniedError("Only lawyers and admins can manage categories.")
    
    cat = svc.create_category(name=request.json["name"], description=request.json.get("description"), actor_id=g.current_user["id"])
    cat["_id"] = str(cat["_id"])
    return created(cat)

@bp.patch("/categories/<cat_id>")
@require_authentication
def edit_category(cat_id):
    cat = svc.update_category(cat_id, request.json, g.current_user["id"], g.current_user.get("roles", []))
    return success(cat)

@bp.delete("/categories/<cat_id>")
@require_authentication
def remove_category(cat_id):
    svc.delete_category(cat_id, g.current_user["id"], g.current_user.get("roles", []))
    return success(message="Deleted")

@bp.get("/stats")
@require_authentication
def get_stats():
    roles = g.current_user.get("roles", [])
    user_type = g.current_user.get("user_type", "")
    
    if "admin" in roles or user_type == "admin":
        stats = svc.get_admin_stats()
    elif "lawyer" in roles or user_type == "lawyer":
        stats = svc.get_lawyer_stats(g.current_user["id"])
    else:
        stats = svc.get_admin_stats()
        
    return success(stats)

@bp.get("")
@require_authentication
def get_documents():
    result = svc.list_documents(
        category=request.args.get("category"),
        search=request.args.get("search"),
        page=int(request.args.get("page", 1)),
        page_size=int(request.args.get("page_size", 20))
    )
    return success(result)




@bp.post("/upload")
@require_authentication
def upload_document():
    roles = g.current_user.get("roles", [])
    user_type = g.current_user.get("user_type", "")
    if "lawyer" not in roles and "admin" not in roles and user_type not in ("lawyer", "admin"):
        raise PermissionDeniedError("Only lawyers and admins can upload.")

    if "file" not in request.files:
        raise ValidationError("No file provided.")
        
    # 1. Save the file
    doc = svc.upload_legal_document(
        title=request.form.get("title"),
        category=request.form.get("category"),
        description=request.form.get("description"),
        file_obj=request.files["file"],
        original_filename=request.files["file"].filename,
        uploaded_by=g.current_user["id"]
    )
    
    # 2. Prepare data for AI Embedding
    doc_for_ingest = {
        "_id": doc["_id"],
        "_source_type": "legal_library", # ✅ Distinguish from case docs
        "owner_id": doc.get("uploaded_by"),
        "storage_url": doc.get("storage_url"),
        "file_type": "pdf",
        "file_name": doc.get("title", "Legal Document"),
        "category": doc.get("category"),
    }
    
    # 3. ✅ Embed in the background (Non-blocking)
    eventlet.spawn_n(ingest_document, doc_for_ingest)
    
    doc["_id"] = str(doc["_id"])
    return created(doc)


# # ==================================================================
# # PART 1 & PART 2: UPLOAD & EMBED
# # ==================================================================
# @bp.post("/upload")
# @require_authentication
# def upload_document():
#     roles = g.current_user.get("roles", [])
#     user_type = g.current_user.get("user_type", "")
#     if "lawyer" not in roles and "admin" not in roles and user_type not in ("lawyer", "admin"):
#         raise PermissionDeniedError("Only lawyers and admins can upload.")

#     if "file" not in request.files:
#         raise ValidationError("No file provided.")
        
#     # Part 1: Save the file (Existing logic)
#     doc = svc.upload_legal_document(
#         title=request.form.get("title"),
#         category=request.form.get("category"),
#         description=request.form.get("description"),
#         file_obj=request.files["file"],
#         original_filename=request.files["file"].filename,
#         uploaded_by=g.current_user["id"]
#     )
    
#     # Part 2: Embed for AI (New logic)
#     # We wrap this in a try/except so that if the AI embedding fails (e.g. quota limit), 
#     # the document is still successfully uploaded and saved to the DB.
#     try:
#         log.info(f"Starting AI embedding for document: {doc['_id']}")
#         ingest_result = ingest_document(doc)
#         log.info(f"✅ AI Embedding complete for doc {doc['_id']}: {ingest_result}")
#     except Exception as e:
#         log.error(f"❌ Failed to embed document {doc['_id']} for AI: {str(e)}")
#         # We don't raise the error, we just log it. The user still gets a successful upload.
    
#     doc["_id"] = str(doc["_id"])
#     return created(doc)


@bp.get("/<doc_id>/download")
@require_authentication
def download_document(doc_id):
    file_path, doc = svc.get_legal_document_file(doc_id=doc_id, action="download")
    return send_file(
        file_path, 
        as_attachment=True, 
        download_name=f"{doc['title']}.pdf"
    )

@bp.get("/<doc_id>/view")
@require_authentication
def view_document(doc_id):
    file_path, doc = svc.get_legal_document_file(doc_id=doc_id, action="view")
    return send_file(
        file_path, 
        as_attachment=False, 
        mimetype='application/pdf',
        download_name=f"{doc['title']}.pdf"
    )

@bp.delete("/<doc_id>")
@require_authentication
def remove_doc(doc_id):
    # ✅ NEW: Remove the AI embeddings first so they don't become orphaned
    try:
        delete_by_source(source_type="document", source_id=doc_id)
        log.info(f"✅ Deleted AI embeddings for doc {doc_id}")
    except Exception as e:
        log.warning(f"Failed to delete AI embeddings for {doc_id}: {e}")

    # Existing logic: Delete the document from DB
    svc.legal_docs_col().delete_one({"_id": ObjectId(str(doc_id))})
    return success(message="Deleted")







# from flask import Blueprint, request, g, send_file
# from bson import ObjectId  # ★ FIX: Added missing import
# from core.response import success, created
# from core.exceptions import ValidationError, PermissionDeniedError
# from core.permissions import require_authentication
# from services import legal_document_service as svc

# bp = Blueprint("legal_documents", __name__)

# @bp.get("/categories")
# @require_authentication
# def get_categories():
#     return success(svc.list_categories())

# @bp.post("/categories")
# @require_authentication
# def add_category():
#     roles = g.current_user.get("roles", [])
#     user_type = g.current_user.get("user_type", "")
#     if "lawyer" not in roles and "admin" not in roles and user_type not in ("lawyer", "admin"):
#         raise PermissionDeniedError("Only lawyers and admins can manage categories.")
    
#     cat = svc.create_category(name=request.json["name"], description=request.json.get("description"), actor_id=g.current_user["id"])
#     cat["_id"] = str(cat["_id"])
#     return created(cat)

# @bp.patch("/categories/<cat_id>")
# @require_authentication
# def edit_category(cat_id):
#     cat = svc.update_category(cat_id, request.json, g.current_user["id"], g.current_user.get("roles", []))
#     return success(cat)

# @bp.delete("/categories/<cat_id>")
# @require_authentication
# def remove_category(cat_id):
#     svc.delete_category(cat_id, g.current_user["id"], g.current_user.get("roles", []))
#     return success(message="Deleted")

# @bp.get("/stats")
# @require_authentication
# def get_stats():
#     # ★ FIX: Connect the stats to your service layer
#     roles = g.current_user.get("roles", [])
#     user_type = g.current_user.get("user_type", "")
    
#     if "admin" in roles or user_type == "admin":
#         stats = svc.get_admin_stats()
#     elif "lawyer" in roles or user_type == "lawyer":
#         stats = svc.get_lawyer_stats(g.current_user["id"])
#     else:
#         stats = svc.get_admin_stats() # Fallback for customers
        
#     return success(stats)

# @bp.get("")
# @require_authentication
# def get_documents():
#     result = svc.list_documents(
#         category=request.args.get("category"),
#         search=request.args.get("search"),
#         page=int(request.args.get("page", 1)),
#         page_size=int(request.args.get("page_size", 20))
#     )
#     return success(result)

# @bp.post("/upload")
# @require_authentication
# def upload_document():
#     roles = g.current_user.get("roles", [])
#     user_type = g.current_user.get("user_type", "")
#     if "lawyer" not in roles and "admin" not in roles and user_type not in ("lawyer", "admin"):
#         raise PermissionDeniedError("Only lawyers and admins can upload.")

#     if "file" not in request.files:
#         raise ValidationError("No file provided.")
        
#     doc = svc.upload_legal_document(
#         title=request.form.get("title"),
#         category=request.form.get("category"),
#         description=request.form.get("description"),
#         file_obj=request.files["file"],
#         original_filename=request.files["file"].filename,
#         uploaded_by=g.current_user["id"]
#     )
#     doc["_id"] = str(doc["_id"])
#     return created(doc)

# @bp.get("/<doc_id>/download")
# @require_authentication
# def download_document(doc_id):
#     file_path, doc = svc.get_legal_document_file(doc_id=doc_id, action="download")
#     return send_file(
#         file_path, 
#         as_attachment=True, 
#         download_name=f"{doc['title']}.pdf"
#     )

# @bp.get("/<doc_id>/view")
# @require_authentication
# def view_document(doc_id):
#     file_path, doc = svc.get_legal_document_file(doc_id=doc_id, action="view")
#     return send_file(
#         file_path, 
#         as_attachment=False, 
#         mimetype='application/pdf',
#         download_name=f"{doc['title']}.pdf"
#     )

# @bp.delete("/<doc_id>")
# @require_authentication
# def remove_doc(doc_id):
#     # Ideally, move this to svc.delete_document() to keep the audit logs consistent
#     svc.legal_docs_col().delete_one({"_id": ObjectId(str(doc_id))})
#     return success(message="Deleted")