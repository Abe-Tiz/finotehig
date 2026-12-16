"""KYC routes — SRS FR-62."""

from flask import Blueprint, g, request,send_file
from bson import ObjectId
from datetime import datetime, timezone

from core.exceptions import NotFoundError, ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from core.database import get_collection
from core.collections import Collections
from core.pagination import paginate_response, parse_pagination_args
from models.kyc_verification import (
    approve_kyc, create_kyc, reject_kyc, kyc_col,
)
from services.notification_service import notify_admins, trigger_activity_notification


bp = Blueprint("kyc", __name__)


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


def _recompute(user_id):
    try:
        from services.lawyer_verification_service import evaluate_lawyer_verification
        evaluate_lawyer_verification(user_id)
    except Exception:
        pass

ALLOWED_FIELDS = {
    "front":          "document_front_url",
    "back":           "document_back_url",
    "selfie":         "selfie_url",
    "license":        "license_document_url",
    "poa":            "poa_document_url",
    "commercial_reg": "commercial_reg_document_url",
    "tax_clearance":  "tax_clearance_url",
    "insurance":      "insurance_document_url",
}


@bp.get("/<kyc_id>/file/<field>")
@require_authentication
def get_kyc_file(kyc_id, field):
    """
    Stream or preview a KYC document by field name.
    field ∈ { front, back, selfie, license }
    """
    if field not in ALLOWED_FIELDS:
        raise ValidationError("Unknown field.")

    try:
        oid = ObjectId(kyc_id)
    except Exception:
        raise ValidationError("Invalid kyc id.")

    rec = kyc_col().find_one({"_id": oid})
    if not rec:
        raise NotFoundError("KYC record not found.")

    # Authorization: allow admin, support, users with kyc.read permission, or the submitter
    user_roles = g.current_user.get("roles") or []
    user_perms = g.current_user.get("permissions") or []
    is_staff = any(r in user_roles for r in ("admin", "support")) or "kyc.read" in user_perms
    is_owner = str(rec.get("user_id")) == str(g.current_user["id"])

    if not (is_staff or is_owner):
        raise ValidationError("Access denied to this document.")

    path = rec.get(ALLOWED_FIELDS[field])
    if not path:
        raise NotFoundError(f"No file stored for '{field}'.")

    import os
    from io import BytesIO

    if not os.path.isfile(path):
        raise NotFoundError("File missing on disk.")

    ext = os.path.splitext(path)[1].lower().lstrip(".") or "bin"
    mimetype = {
        "png":  "image/png",
        "jpg":  "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "gif":  "image/gif",
        "pdf":  "application/pdf",
    }.get(ext, "application/octet-stream")

    as_attachment = request.args.get("download", "0") in ("1", "true")

    # If the file was saved in encrypted format, decrypt it before streaming
    doc = get_collection(Collections.DOCUMENTS).find_one({"storage_url": path})
    if doc and doc.get("encryption_nonce"):
        from core.file_handler import read_file
        try:
            raw = read_file(
                path,
                nonce_b64=doc.get("encryption_nonce"),
                checksum=doc.get("checksum"),
            )
            return send_file(
                BytesIO(raw),
                mimetype=mimetype,
                as_attachment=as_attachment,
                download_name=f"kyc-{field}.{ext}",
                max_age=0,
            )
        except Exception:
            pass

    return send_file(
        path,
        mimetype=mimetype,
        as_attachment=as_attachment,
        download_name=f"kyc-{field}.{ext}",
    )

# ==================================================================
# Submit
# ==================================================================
@bp.post("/submit")
@require_authentication
def submit_kyc():
    body = _json()
    for f in ("document_type", "document_number", "document_front_url"):
        if not body.get(f):
            raise ValidationError(f"'{f}' is required.")

    user_role = (g.current_user.get("roles") or ["customer"])[0]
    user_type = body.get("user_type") or user_role

    doc = create_kyc(
        user_id=g.current_user["id"],
        document_type=body["document_type"],
        document_number=body["document_number"],
        document_front_url=body["document_front_url"],
        document_back_url=body.get("document_back_url"),
        selfie_url=body.get("selfie_url"),
        license_document_url=body.get("license_document_url"),
        poa_document_url=body.get("poa_document_url"),
        commercial_reg_document_url=body.get("commercial_reg_document_url"),
        tax_clearance_url=body.get("tax_clearance_url"),
        insurance_document_url=body.get("insurance_document_url"),
        user_type=user_type,
        first_name=body.get("first_name"),
        father_name=body.get("father_name"),
        grandfather_name=body.get("grandfather_name"),
        nationality=body.get("nationality", "ET"),
        license_number=body.get("license_number"),
        license_level=body.get("license_level"),
        advocate_type=body.get("advocate_type"),
        license_expiry_date=body.get("license_expiry_date"),
        bar_association=body.get("bar_association"),
        efaa_membership_number=body.get("efaa_membership_number"),
        insurance_policy_number=body.get("insurance_policy_number"),
        insurance_provider=body.get("insurance_provider"),
        disciplinary_cleared=body.get("disciplinary_cleared", True),
        fayda_consent=body.get("fayda_consent", False),
        tin_number=body.get("tin_number"),
        date_of_birth=body.get("date_of_birth"),
        address=body.get("address"),
        company_name=body.get("company_name"),
        entity_type=body.get("entity_type"),
        poa_number=body.get("poa_number"),
        is_pep=body.get("is_pep", False),
        pep_category=body.get("pep_category"),
        pep_details=body.get("pep_details"),
        ubo_declaration=body.get("ubo_declaration"),
        source_of_funds=body.get("source_of_funds"),
    )

    # Reflect "pending" & KYC details on the user document
    try:
        user_updates = {
            "kyc_status": "pending",
            "kyc_submitted_at": datetime.now(timezone.utc),
            "kyc_document_type": body["document_type"],
            "kyc_document_number": body["document_number"],
            "updated_at": datetime.now(timezone.utc),
        }
        if doc.get("full_name"):
            user_updates["full_name"] = doc["full_name"]
        if body.get("license_number"):
            user_updates["license_number"] = body["license_number"]
        if body.get("tin_number"):
            user_updates["tin_number"] = body["tin_number"]
        if body.get("license_level"):
            user_updates["license_level"] = body["license_level"]
        if body.get("advocate_type"):
            user_updates["advocate_type"] = body["advocate_type"]
        if body.get("license_expiry_date"):
            user_updates["license_expiry_date"] = body["license_expiry_date"]
        if body.get("efaa_membership_number"):
            user_updates["efaa_membership_number"] = body["efaa_membership_number"]
        if body.get("insurance_policy_number"):
            user_updates["insurance_policy_number"] = body["insurance_policy_number"]
        if body.get("entity_type"):
            user_updates["entity_type"] = body["entity_type"]
        if "is_pep" in body:
            user_updates["is_pep"] = bool(body["is_pep"])

        get_collection(Collections.USERS).update_one(
            {"_id": ObjectId(g.current_user["id"])},
            {"$set": user_updates},
        )
    except Exception:
        pass

    _recompute(g.current_user["id"])

    # ★ NOTIFY ADMINS
    try:
        notify_admins(
            template_code="activity.kyc_submitted",
            payload={"actor_name": g.current_user.get("full_name", "A user")},
            channels=["in_app", "email", "telegram"]
        )
    except Exception as e:
        pass

    return created({"id": str(doc["_id"]), "status": doc["status"]})


# ==================================================================
# Approve
# ==================================================================
@bp.post("/<kyc_id>/approve")
@require_permission("kyc.approve")
def approve(kyc_id):
    body = _json()
    doc = approve_kyc(
        kyc_id=kyc_id,
        verified_by=g.current_user["id"],
        tier=int(body.get("tier", 1)),
    )

    if doc:
        try:
            get_collection(Collections.USERS).update_one(
                {"_id": ObjectId(doc["user_id"])},
                {"$set": {
                    "kyc_status": "approved",
                    "kyc_tier": int(body.get("tier", 1)),
                    "kyc_verified_at": datetime.now(timezone.utc),
                    "updated_at": datetime.now(timezone.utc),
                }},
            )
        except Exception:
            pass

        _recompute(doc["user_id"])

               # ★ NOTIFY USER
        try:
            trigger_activity_notification(
                actor_id=g.current_user["id"],
                recipient_id=doc["user_id"],
                action="kyc_approved",
                entity_name="KYC Verification",
                extra_data={}
            )
        except Exception:
            pass

    return success({"status": doc["status"] if doc else None})


# ==================================================================
# Reject
# ==================================================================
@bp.post("/<kyc_id>/reject")
@require_permission("kyc.reject")
def reject(kyc_id):
    body = _json()
    doc = reject_kyc(
        kyc_id=kyc_id,
        verified_by=g.current_user["id"],
        reason=body.get("reason", "Not specified"),
    )

    if doc:
        try:
            get_collection(Collections.USERS).update_one(
                {"_id": ObjectId(doc["user_id"])},
                {"$set": {
                    "kyc_status": "rejected",
                    "kyc_rejection_reason": body.get("reason", "Not specified"),
                    "updated_at": datetime.now(timezone.utc),
                }},
            )
        except Exception:
            pass

        _recompute(doc["user_id"])

        # ★ NOTIFY USER
        try:
            trigger_activity_notification(
                actor_id=g.current_user["id"],
                recipient_id=doc["user_id"],
                action="kyc_rejected",
                entity_name="KYC Verification",
                extra_data={"reason": body.get("reason", "Not specified")}
            )
        except Exception:
            pass

    return success({"status": doc["status"] if doc else None})


# ==================================================================
# Pending queue (paginated)
# ==================================================================
@bp.get("/pending")
@require_permission("kyc.read")
def list_pending():
    """
    Paginated list of pending KYC verifications.

    Query params:
      page, page_size — pagination
      status          — pending (default) | approved | rejected | all
    """
    page, page_size = parse_pagination_args(request.args)

    status = request.args.get("status") or "pending"
    q = {}
    if status != "all":
        q["status"] = status

    items, meta = paginate_response(
        collection=kyc_col(),
        query=q,
        page=page,
        page_size=page_size,
        sort=[("created_at", -1)],
    )

    # Hydrate owner name for the admin table
    try:
        owner_ids = []
        for it in items:
            oid = it.get("user_id")
            if oid:
                try:
                    owner_ids.append(ObjectId(str(oid)))
                except Exception:
                    pass
        if owner_ids:
            users = list(get_collection(Collections.USERS).find(
                {"_id": {"$in": owner_ids}},
                {"full_name": 1, "email": 1, "roles": 1},
            ))
            by_id = {str(u["_id"]): u for u in users}
            for it in items:
                u = by_id.get(str(it.get("user_id") or ""))
                if u:
                    it["owner_name"] = it.get("full_name") or u.get("full_name")
                    it["owner_email"] = u.get("email")
                    if not it.get("user_type"):
                        it["user_type"] = "lawyer" if "lawyer" in (u.get("roles") or []) else "customer"
    except Exception:
        pass

    return success(items, meta={"pagination": meta})











# """KYC routes — SRS FR-62."""

# from flask import Blueprint, g, request

# from core.exceptions import ValidationError
# from core.permissions import require_authentication, require_permission
# from core.response import created, success
# from models.kyc_verification import approve_kyc, create_kyc, kyc_col
# from bson import ObjectId

# bp = Blueprint("kyc", __name__)


# def _json() -> dict:
#     body = request.get_json(silent=True)
#     if not isinstance(body, dict):
#         raise ValidationError("Request body must be a JSON object.")
#     return body


# @bp.post("/submit")
# @require_authentication
# def submit_kyc():
#     body = _json()
#     for f in ("document_type", "document_number", "document_front_url"):
#         if not body.get(f):
#             raise ValidationError(f"'{f}' is required.")
#     doc = create_kyc(
#         user_id=g.current_user["id"],
#         document_type=body["document_type"],
#         document_number=body["document_number"],
#         document_front_url=body["document_front_url"],
#         document_back_url=body.get("document_back_url"),
#         selfie_url=body.get("selfie_url"),
#     )
#     return created({"id": str(doc["_id"]), "status": doc["status"]})


# # @bp.post("/<kyc_id>/approve")
# # @require_permission("kyc.approve")
# # def approve(kyc_id):
# #     body = _json()
# #     doc = approve_kyc(
# #         kyc_id=kyc_id,
# #         verified_by=g.current_user["id"],
# #         tier=int(body.get("tier", 1)),
# #     )
# #     return success({"status": doc["status"] if doc else None})

# @bp.post("/<kyc_id>/approve")
# @require_permission("kyc.approve")
# def approve(kyc_id):
#     body = _json()
#     doc = approve_kyc(
#         kyc_id=kyc_id,
#         verified_by=g.current_user["id"],
#         tier=int(body.get("tier", 1)),
#     )

#     # ---- NEW: reflect approval on the user document ----
#     if doc:
#         from core.database import get_collection
#         from core.collections import Collections
#         from datetime import datetime, timezone

#         get_collection(Collections.USERS).update_one(
#             {"_id": ObjectId(doc["user_id"])},
#             {
#                 "$set": {
#                     "kyc_status": "verified",
#                     "kyc_tier": int(body.get("tier", 1)),
#                     "kyc_verified_at": datetime.now(timezone.utc),
#                     "updated_at": datetime.now(timezone.utc),
#                 }
#             },
#         )
#     # --------------------------------------------------

#     return success({"status": doc["status"] if doc else None})

# @bp.post("/<kyc_id>/reject")
# @require_permission("kyc.reject")
# def reject(kyc_id):
#     from models.kyc_verification import reject_kyc
#     body = _json()
#     doc = reject_kyc(
#         kyc_id=kyc_id,
#         verified_by=g.current_user["id"],
#         reason=body.get("reason", "Not specified"),
#     )
#     return success({"status": doc["status"] if doc else None})


# @bp.get("/pending")
# @require_permission("kyc.read")
# def list_pending():
#     items = list(kyc_col().find({"status": "pending"}).limit(100))
#     for it in items:
#         it["_id"] = str(it["_id"])
#         it["user_id"] = str(it["user_id"])
#     return success(items)