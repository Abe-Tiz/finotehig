"""Document routes — SRS §3.4."""



import eventlet

from services.rag.ingestion_service import ingest_document

from flask import Blueprint, g, request,send_file
from io import BytesIO
from core.file_handler import read_file


from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.document_schema import DocumentShareSchema, FolderCreateSchema
from services import document_service

from core.exceptions import BusinessRuleError, NotFoundError
from core.logger import get_logger


log = get_logger(__name__)

bp = Blueprint("documents", __name__)


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


# ---------- Folders ----------
@bp.post("/folders")
@require_permission("document.create")
def create_folder():
    data = FolderCreateSchema().load(_json())
    folder = document_service.create_doc_folder(
        owner_id=g.current_user["id"],
        name=data["name"],
        case_id=data.get("case_id"),
        parent_folder_id=data.get("parent_folder_id"),
    )
    return created(folder, message="Folder created.")


@bp.get("/folders")
@require_permission("document.read")
def list_folders():
    case_id = request.args.get("case_id")
    return success(document_service.get_doc_folders(
        owner_id=g.current_user["id"], case_id=case_id
    ))






# ---------- Upload / List / Get ----------
@bp.post("/upload")
@require_permission("document.create")
def upload():
    if "file" not in request.files:
        raise ValidationError("'file' part is required.")
    file = request.files["file"]
    if not file.filename:
        raise ValidationError("Filename is required.")

    case_id = request.form.get("case_id")
    folder_id = request.form.get("folder_id")
    tags = request.form.getlist("tags") or None

    doc = document_service.upload_document(
        owner_id=g.current_user["id"],
        file_obj=file,
        original_filename=file.filename,
        case_id=case_id,
        folder_id=folder_id,
        metadata_tags=tags,
        ip_address=request.remote_addr,
        user_agent=request.headers.get("User-Agent"),
    )
    # return created(doc, message="Document uploaded.")

    doc_for_ingest = {
            "_id": doc["_id"],
            "_source_type": "case_document", # ✅ Distinguish from legal docs
            "owner_id": doc.get("owner_id") or doc.get("uploaded_by"),
            "storage_url": doc.get("storage_url"),
            "file_type": doc.get("file_type", "pdf"),
            "file_name": doc.get("file_name", "Case Document"),
            "encryption_nonce": doc.get("encryption_nonce"),
            "checksum": doc.get("checksum"),
            "case_id": doc.get("case_id")
        }
        
    # ✅ Embed in the background
    eventlet.spawn_n(ingest_document, doc_for_ingest)

    return created(doc)


@bp.get("")
@require_permission("document.read")
def list_docs():
    return success(document_service.list_my_documents(
        actor_id=g.current_user["id"],
        roles=_roles(),
        case_id=request.args.get("case_id"),
        folder_id=request.args.get("folder_id"),
        tags=request.args.getlist("tag") or None,
        search=request.args.get("search"),
    ))


@bp.get("/<document_id>")
@require_permission("document.read")
def get_doc(document_id):
    return success(document_service.get_document(
        document_id=document_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
        action="view",
        ip_address=request.remote_addr,
        user_agent=request.headers.get("User-Agent"),
    ))


# @bp.get("/<document_id>/download")
# @require_permission("document.read")
# def download_doc(document_id):
#     # Access log + permission check
#     doc = document_service.download_document(
#         document_id=document_id,
#         actor_id=g.current_user["id"],
#         roles=_roles(),
#         ip_address=request.remote_addr,
#         user_agent=request.headers.get("User-Agent"),
#     )
#     # Decrypt + stream
#     raw = read_file(doc["storage_url"], nonce_b64=doc.get("encryption_nonce"))
#     return send_file(
#         BytesIO(raw),
#         mimetype="application/octet-stream",
#         as_attachment=True,
#         download_name=doc["file_name"],
#     )


@bp.get("/<document_id>/download")
@require_permission("document.read")
def download_doc(document_id):
    # Access check + log
    doc = document_service.download_document(
        document_id=document_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
        ip_address=request.remote_addr,
        user_agent=request.headers.get("User-Agent"),
    )
    # Decrypt + stream back
    try:
        raw = read_file(
            doc["storage_url"],
            nonce_b64=doc.get("encryption_nonce"),
            checksum=doc.get("checksum"),
        )
    except FileNotFoundError:
        raise NotFoundError("File not found on storage.")
    except Exception as e:
        log.exception("Decryption failed for document %s: %s", document_id, e)
        raise BusinessRuleError("Failed to decrypt document.")

    mime = {
        "pdf": "application/pdf",
        "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "png": "image/png",
    }.get(doc["file_type"], "application/octet-stream")

    return send_file(
        BytesIO(raw),
        mimetype=mime,
        as_attachment=True,
        download_name=doc["file_name"],
        max_age=0,
    )


# ---------- Versions ----------
@bp.post("/<document_id>/versions")
@require_permission("document.update")
def add_version(document_id):
    if "file" not in request.files:
        raise ValidationError("'file' part is required.")
    file = request.files["file"]
    return created(document_service.add_document_version(
        document_id=document_id,
        file_obj=file,
        original_filename=file.filename,
        actor_id=g.current_user["id"],
        roles=_roles(),
        change_note=request.form.get("change_note"),
    ), message="Version added.")


@bp.get("/<document_id>/versions")
@require_permission("document.read")
def list_versions(document_id):
    return success(document_service.get_document_versions(
        document_id=document_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
    ))


# ---------- Sharing ----------
@bp.post("/<document_id>/share")
@require_permission("document.update")
def share(document_id):
    data = DocumentShareSchema().load(_json())
    return success(document_service.share_document_with(
        document_id=document_id,
        shared_with_user_id=data.get("shared_with_user_id"),
        email=data.get("email"),
        permission=data["permission"],
        actor_id=g.current_user["id"],
        roles=_roles(),
        expires_at=data.get("expires_at"),
    ), message="Document shared.")

@bp.delete("/<document_id>/share/<user_id>")
@require_permission("document.update")
def unshare(document_id, user_id):
    document_service.unshare_document(
        document_id=document_id,
        user_id=user_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
    )
    return success(message="Share revoked.")


# ---------- Access Logs ----------
@bp.get("/<document_id>/access-logs")
@require_permission("document.read")
def access_logs(document_id):
    return success(document_service.get_access_logs(
        document_id=document_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
    ))


# ---------- Delete ----------
@bp.delete("/<document_id>")
@require_permission("document.delete")
def delete_doc(document_id):
    document_service.remove_document(
        document_id=document_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
    )
    return success(message="Document deleted.")



@bp.get("/<document_id>/shares")
@require_permission("document.read")
def list_document_shares(document_id):
    return success(document_service.get_document_shares(
        document_id=document_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
    ))



@bp.delete("/folders/<folder_id>")
@require_permission("document.create")
def delete_folder(folder_id):
    document_service.delete_doc_folder(
        folder_id=folder_id,
        actor_id=g.current_user["id"],
        roles=_roles(),
    )
    return success(message="Folder deleted.")