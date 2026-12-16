from io import BytesIO
from flask import Blueprint, g, request, send_file

from core.exceptions import NotFoundError, ValidationError
from core.file_handler import read_file
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.credential_schema import (
    CredentialLinkSchema, CredentialUpdateSchema,
    PublicationCreateSchema, VerifySchema,
)
from services import credential_service

bp = Blueprint("credentials", __name__)



def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


# def _recompute_lawyer_verification(user_id):
#     """Best-effort — never raise, never block the request."""
#     try:
#         from services.lawyer_verification_service import evaluate_lawyer_verification
#         if user_id:
#             evaluate_lawyer_verification(user_id)
#     except Exception:
#         pass


def _recompute(user_id):
    try:
        from services.lawyer_verification_service import evaluate_lawyer_verification
        evaluate_lawyer_verification(user_id)
    except Exception:
        pass

# ==================================================================
# UPLOAD mode (encrypted file)
# ==================================================================
@bp.post("/upload")
@require_permission("credential.create")
def upload():
    """Upload credential as an encrypted file (multipart/form-data)."""
    if "file" not in request.files:
        raise ValidationError("'file' is required.")
    file = request.files["file"]
    if not file.filename:
        raise ValidationError("Filename is required.")

    data = {
        "credential_type": request.form.get("credential_type"),
        "title": request.form.get("title"),
        "issuing_institution": request.form.get("issuing_institution"),
        "issue_date": request.form.get("issue_date"),
        "expiry_date": request.form.get("expiry_date"),
    }
    for f in ("credential_type", "title", "issuing_institution"):
        if not data.get(f):
            raise ValidationError(f"'{f}' is required.")

    cred = credential_service.upload_credential_file(
        lawyer_id=g.current_user["id"],
        file_obj=file,
        original_filename=file.filename,
        data=data,
    )

    _recompute(g.current_user["id"])
    return created(credential_service._serialize(cred), message="Credential uploaded.")


@bp.get("/<credential_id>/download")
@require_authentication
def download_credential(credential_id):
    """Stream the decrypted credential file (owner or admin only)."""
    c = credential_service.get_credential_raw(credential_id=credential_id)
    if c["storage_mode"] != "upload":
        raise ValidationError("This credential is stored as an external link.")
    if "admin" not in g.current_user.get("roles", []) and str(c["lawyer_id"]) != str(g.current_user["id"]):
        raise ValidationError("Access denied.")

    from models.document import find_document
    doc = find_document(str(c["document_id"]))
    if not doc:
        raise NotFoundError("Underlying file not found.")

    try:
        raw = read_file(
            doc["storage_url"],
            nonce_b64=doc.get("encryption_nonce"),
            checksum=doc.get("checksum"),
        )
    except FileNotFoundError:
        raise NotFoundError("File not found on storage.")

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


# ==================================================================
# LINK mode (external URL)
# ==================================================================
@bp.post("/link")
@require_permission("credential.create")
def add_link():
    data = CredentialLinkSchema().load(_json())
    cred = credential_service.add_credential_link(
        lawyer_id=g.current_user["id"], data=data,
    )
    return created(credential_service._serialize(cred), message="Credential link registered.")


@bp.get("/verify-queue")
@require_permission("credential.verify")
def verify_queue():
    """
    List credentials pending human verification.

    Query params:
      page, page_size   — pagination
      credential_type   — license | degree | specialization | cle
      storage_mode      — upload | link
      status            — pending (default) | verified | rejected | all
    """
    from core.pagination import paginate_response, parse_pagination_args
    from core.database import get_collection
    from core.collections import Collections
    from bson import ObjectId

    page, page_size = parse_pagination_args(request.args)

    q: dict = {}

    status = request.args.get("status") or "pending"
    if status != "all":
        q["verification_status"] = status

    if request.args.get("credential_type"):
        q["credential_type"] = request.args["credential_type"]

    if request.args.get("storage_mode"):
        q["storage_mode"] = request.args["storage_mode"]

    items, meta = paginate_response(
        collection=get_collection(Collections.LAWYER_CREDENTIALS),
        query=q,
        page=page,
        page_size=page_size,
        sort=[("created_at", -1)],
    )

    # Hydrate owner display name from `users`
    try:
        owner_ids = []
        for it in items:
            oid = it.get("lawyer_id") or it.get("user_id")
            if oid:
                try:
                    owner_ids.append(ObjectId(str(oid)))
                except Exception:
                    pass

        if owner_ids:
            users = list(get_collection(Collections.USERS).find(
                {"_id": {"$in": owner_ids}},
                {"full_name": 1, "email": 1},
            ))
            by_id = {str(u["_id"]): u for u in users}
            for it in items:
                oid = str(it.get("lawyer_id") or it.get("user_id") or "")
                u = by_id.get(oid)
                if u:
                    it["owner_name"]  = u.get("full_name")
                    it["owner_email"] = u.get("email")
    except Exception:
        pass

    return success(items, meta={"pagination": meta})

# ==================================================================
# Read / Update / Delete
# ==================================================================
@bp.get("/me")
@require_authentication
def my_credentials():
    return success(credential_service.my_credentials(lawyer_id=g.current_user["id"]))


@bp.get("/<credential_id>")
@require_authentication
def get_one(credential_id):
    return success(credential_service.get_credential(credential_id=credential_id))


@bp.patch("/<credential_id>")
@require_permission("credential.update")
def edit(credential_id):
    data = CredentialUpdateSchema().load(_json(), partial=True)
    return success(credential_service.update_my_credential(
        credential_id=credential_id,
        lawyer_id=g.current_user["id"],
        updates=data,
    ))


@bp.delete("/<credential_id>")
@require_permission("credential.update")
def delete(credential_id):
    credential_service.delete_my_credential(
        credential_id=credential_id,
        lawyer_id=g.current_user["id"],
    )

    _recompute(g.current_user["id"])
    return success(message="Credential deleted.")


# ==================================================================
# Verification (admin)
# ==================================================================
@bp.post("/<credential_id>/verify")
@require_permission("credential.verify")
def verify(credential_id):
    data = VerifySchema().load(_json())

    result = credential_service.verify(
        credential_id=credential_id,
        status=data["status"],
        actor_id=g.current_user["id"],
        rejection_reason=data.get("rejection_reason"),
    )

    owner_id = (
        (result or {}).get("user_id")
        or (result or {}).get("lawyer_id")
    )
    _recompute(owner_id)

    return success(result)

# ==================================================================
# Publications
# ==================================================================
@bp.post("/publications")
@require_permission("publication.create")
def add_publication():
    data = PublicationCreateSchema().load(_json())
    return created(credential_service.add_publication(
        lawyer_id=g.current_user["id"], data=data,
    ))


@bp.get("/publications/me")
@require_authentication
def my_publications():
    return success(credential_service.my_publications(lawyer_id=g.current_user["id"]))


# ==================================================================
# Public extras
# ==================================================================
@bp.get("/lawyer/<lawyer_id>/profile-extra")
@require_authentication
def public_profile(lawyer_id):
    return success(credential_service.lawyer_public_profile_extra(lawyer_id=lawyer_id))








# """
# Credential routes — SRS FR-143 → FR-145.

# Two upload paths:
# - POST /credentials/upload       → multipart file (encrypted)
# - POST /credentials/link         → JSON with external_url
# """

# from io import BytesIO
# from flask import Blueprint, g, request, send_file

# from core.exceptions import NotFoundError, ValidationError
# from core.file_handler import read_file
# from core.permissions import require_authentication, require_permission
# from core.response import created, success
# from schemas.credential_schema import (
#     CredentialLinkSchema, CredentialUpdateSchema,
#     PublicationCreateSchema, VerifySchema,
# )
# from services import credential_service

# bp = Blueprint("credentials", __name__)


# def _json() -> dict:
#     b = request.get_json(silent=True)
#     if not isinstance(b, dict):
#         raise ValidationError("JSON body required.")
#     return b


# # ==================================================================
# # UPLOAD mode (encrypted file)
# # ==================================================================
# @bp.post("/upload")
# @require_permission("credential.create")
# def upload():
#     """Upload credential as an encrypted file (multipart/form-data)."""
#     if "file" not in request.files:
#         raise ValidationError("'file' is required.")
#     file = request.files["file"]
#     if not file.filename:
#         raise ValidationError("Filename is required.")

#     # Metadata comes as form fields
#     data = {
#         "credential_type": request.form.get("credential_type"),
#         "title": request.form.get("title"),
#         "issuing_institution": request.form.get("issuing_institution"),
#         "issue_date": request.form.get("issue_date"),
#         "expiry_date": request.form.get("expiry_date"),
#     }
#     for f in ("credential_type", "title", "issuing_institution"):
#         if not data.get(f):
#             raise ValidationError(f"'{f}' is required.")

#     cred = credential_service.upload_credential_file(
#         lawyer_id=g.current_user["id"],
#         file_obj=file,
#         original_filename=file.filename,
#         data=data,
#     )
#     return created(credential_service._serialize(cred), message="Credential uploaded.")


# @bp.get("/<credential_id>/download")
# @require_authentication
# def download_credential(credential_id):
#     """Stream the decrypted credential file (owner or admin only)."""
#     c = credential_service.get_credential_raw(credential_id=credential_id)
#     if c["storage_mode"] != "upload":
#         raise ValidationError("This credential is stored as an external link.")
#     if "admin" not in g.current_user.get("roles", []) and str(c["lawyer_id"]) != str(g.current_user["id"]):
#         raise ValidationError("Access denied.")

#     from models.document import find_document
#     doc = find_document(str(c["document_id"]))
#     if not doc:
#         raise NotFoundError("Underlying file not found.")

#     try:
#         raw = read_file(
#             doc["storage_url"],
#             nonce_b64=doc.get("encryption_nonce"),
#             checksum=doc.get("checksum"),
#         )
#     except FileNotFoundError:
#         raise NotFoundError("File not found on storage.")

#     mime = {
#         "pdf": "application/pdf",
#         "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
#         "jpg": "image/jpeg",
#         "jpeg": "image/jpeg",
#         "png": "image/png",
#     }.get(doc["file_type"], "application/octet-stream")

#     return send_file(
#         BytesIO(raw),
#         mimetype=mime,
#         as_attachment=True,
#         download_name=doc["file_name"],
#         max_age=0,
#     )


# # ==================================================================
# # LINK mode (external URL)
# # ==================================================================
# @bp.post("/link")
# @require_permission("credential.create")
# def add_link():
#     data = CredentialLinkSchema().load(_json())
#     cred = credential_service.add_credential_link(
#         lawyer_id=g.current_user["id"], data=data,
#     )
#     return created(credential_service._serialize(cred), message="Credential link registered.")


# # ==================================================================
# # Read / Update / Delete
# # ==================================================================
# @bp.get("/me")
# @require_authentication
# def my_credentials():
#     return success(credential_service.my_credentials(lawyer_id=g.current_user["id"]))


# @bp.get("/<credential_id>")
# @require_authentication
# def get_one(credential_id):
#     return success(credential_service.get_credential(credential_id=credential_id))


# @bp.patch("/<credential_id>")
# @require_permission("credential.update")
# def edit(credential_id):
#     data = CredentialUpdateSchema().load(_json(), partial=True)
#     return success(credential_service.update_my_credential(
#         credential_id=credential_id,
#         lawyer_id=g.current_user["id"],
#         updates=data,
#     ))


# @bp.delete("/<credential_id>")
# @require_permission("credential.update")
# def delete(credential_id):
#     credential_service.delete_my_credential(
#         credential_id=credential_id,
#         lawyer_id=g.current_user["id"],
#     )
#     return success(message="Credential deleted.")


# # ==================================================================
# # Verification (admin)
# # ==================================================================
# @bp.post("/<credential_id>/verify")
# @require_permission("credential.verify")
# def verify(credential_id):
#     data = VerifySchema().load(_json())
#     return success(credential_service.verify(
#         credential_id=credential_id,
#         status=data["status"],
#         actor_id=g.current_user["id"],
#         rejection_reason=data.get("rejection_reason"),
#     ))


# # ==================================================================
# # Publications
# # ==================================================================
# @bp.post("/publications")
# @require_permission("publication.create")
# def add_publication():
#     data = PublicationCreateSchema().load(_json())
#     return created(credential_service.add_publication(
#         lawyer_id=g.current_user["id"], data=data,
#     ))


# @bp.get("/publications/me")
# @require_authentication
# def my_publications():
#     return success(credential_service.my_publications(lawyer_id=g.current_user["id"]))


# # ==================================================================
# # Public extras
# # ==================================================================
# @bp.get("/lawyer/<lawyer_id>/profile-extra")
# @require_authentication
# def public_profile(lawyer_id):
#     return success(credential_service.lawyer_public_profile_extra(lawyer_id=lawyer_id))