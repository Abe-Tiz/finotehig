"""
Credential service — SRS FR-143 → FR-145.
Supports encrypted file uploads (via document pipeline) AND external links
(Credly, LinkedIn, etc.).
"""

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    NotFoundError, PermissionDeniedError, ValidationError,
)
from core.file_handler import allowed_file, save_file
from core.logger import get_logger
from models.document import create_document
from models.lawyer_credential import (
    create_credential, find_credential, list_for_lawyer,
    set_verification, soft_delete, update_credential,
)
from models.lawyer_publication import create_publication, list_for_lawyer as list_pubs
from services.notification_service import notify_admins, trigger_activity_notification


log = get_logger(__name__)


# ==================================================================
# Upload credential (encrypted file)
# ==================================================================
def upload_credential_file(
    *,
    lawyer_id: str,
    file_obj,
    original_filename: str,
    data: dict,
) -> dict:
    """
    Upload a credential as an encrypted file.
    - File is encrypted with AES-256-GCM (same pipeline as documents).
    - Nonce + checksum stored alongside the document.
    - Reference to the document is stored on the credential row.
    """
    if not allowed_file(original_filename):
        raise ValidationError("Allowed types: pdf, docx, jpg, jpeg, png.")

    # Save encrypted
    try:
        stored = save_file(
            owner_id=lawyer_id,
            file_obj=file_obj,
            original_filename=original_filename,
            case_id=None,
        )
    except ValueError as e:
        raise ValidationError(str(e))

    # Register as a document so it's tracked (access-logged, versioned)
    doc = create_document(
        owner_id=lawyer_id,
        file_name=stored["file_name"],
        file_type=stored["file_type"],
        file_size_bytes=stored["file_size_bytes"],
        storage_url=stored["storage_url"],
        checksum=stored["checksum"],
        case_id=None,
        folder_id=None,
        metadata_tags=["credential", data.get("credential_type", "other")],
        encryption_nonce=stored.get("encryption_nonce"),
    )

    cred = create_credential(
        lawyer_id=lawyer_id,
        credential_type=data["credential_type"],
        title=data["title"],
        issuing_institution=data["issuing_institution"],
        storage_mode="upload",
        document_id=str(doc["_id"]),
        issue_date=data.get("issue_date"),
        expiry_date=data.get("expiry_date"),
    )

    write_audit(
        module="credential", action="created",
        entity_type="credential", entity_id=cred["_id"],
        after_state={
            "type": cred["credential_type"],
            "title": cred["title"],
            "storage_mode": "upload",
            "document_id": str(doc["_id"]),
            "checksum": stored["checksum"],
        },
        actor_id=ObjectId(lawyer_id),
    )

    # ★ NOTIFY ADMINS
    try:
        notify_admins(
            template_code="activity.credential_submitted",
            payload={"actor_name": "A lawyer", "entity_name": cred["title"]},
            channels=["in_app", "email","telegram"]
        )
    except Exception:
        pass

    return cred


# ==================================================================
# Link credential (external URL)
# ==================================================================
def add_credential_link(*, lawyer_id: str, data: dict) -> dict:
    """
    Register a credential held externally (Credly badge, LinkedIn certification,
    Coursera certificate, bar association license lookup URL, etc.).
    """
    external_url = (data.get("external_url") or "").strip()
    if not external_url.startswith(("http://", "https://")):
        raise ValidationError("external_url must start with http:// or https://")

    cred = create_credential(
        lawyer_id=lawyer_id,
        credential_type=data["credential_type"],
        title=data["title"],
        issuing_institution=data["issuing_institution"],
        storage_mode="link",
        external_url=external_url,
        external_source=data.get("external_source"),
        credential_id_external=data.get("credential_id_external"),
        issue_date=data.get("issue_date"),
        expiry_date=data.get("expiry_date"),
    )

    write_audit(
        module="credential", action="created",
        entity_type="credential", entity_id=cred["_id"],
        after_state={
            "type": cred["credential_type"],
            "title": cred["title"],
            "storage_mode": "link",
            "external_url": external_url,
            "external_source": data.get("external_source"),
        },
        actor_id=ObjectId(lawyer_id),
    )

        # ★ NOTIFY ADMINS
    try:
        notify_admins(
            template_code="activity.credential_submitted",
            payload={"actor_name": "A lawyer", "entity_name": cred["title"]},
            channels=["in_app", "email","telegram"]
        )
    except Exception:
        pass

    return cred


# ==================================================================
# Read
# ==================================================================
def _serialize(cred: dict) -> dict:
    """Attach file download metadata + nonce for upload-mode credentials."""
    out = {**cred}
    out["_id"] = str(out["_id"])
    out["lawyer_id"] = str(out["lawyer_id"])
    if out.get("verified_by"):
        out["verified_by"] = str(out["verified_by"])

    if out.get("storage_mode") == "upload" and out.get("document_id"):
        out["document_id"] = str(out["document_id"])
        # Attach a virtual download URL
        out["download_url"] = f"/api/v1/credentials/{out['_id']}/download"
    return out


def my_credentials(*, lawyer_id: str) -> list[dict]:
    items = list_for_lawyer(lawyer_id)
    return [_serialize(c) for c in items]


def get_credential(*, credential_id: str) -> dict:
    c = find_credential(credential_id)
    if not c:
        raise NotFoundError("Credential not found.")
    return _serialize(c)


def get_credential_raw(*, credential_id: str) -> dict:
    """Return the raw DB document (for download route)."""
    c = find_credential(credential_id)
    if not c:
        raise NotFoundError("Credential not found.")
    return c


# ==================================================================
# Update / Delete
# ==================================================================
def update_my_credential(
    *, credential_id: str, lawyer_id: str, updates: dict,
) -> dict:
    c = find_credential(credential_id)
    if not c:
        raise NotFoundError("Credential not found.")
    if str(c["lawyer_id"]) != str(lawyer_id):
        raise PermissionDeniedError("You can only edit your own credentials.")
    if c["verification_status"] == "verified":
        raise ValidationError("Verified credentials cannot be edited.")

    allowed = {"title", "issuing_institution", "issue_date", "expiry_date",
               "external_url", "external_source", "credential_id_external"}
    filtered = {k: v for k, v in updates.items() if k in allowed}
    if not filtered:
        raise ValidationError("No valid fields.")
    if "external_url" in filtered and filtered["external_url"]:
        if not str(filtered["external_url"]).startswith(("http://", "https://")):
            raise ValidationError("external_url must be http:// or https://")

    updated = update_credential(credential_id, filtered)
    write_audit(
        module="credential", action="updated",
        entity_type="credential", entity_id=c["_id"],
        before_state={k: c.get(k) for k in filtered},
        after_state=filtered,
        actor_id=ObjectId(lawyer_id),
    )
    return _serialize(updated)


def delete_my_credential(*, credential_id: str, lawyer_id: str) -> None:
    c = find_credential(credential_id)
    if not c:
        raise NotFoundError("Credential not found.")
    if str(c["lawyer_id"]) != str(lawyer_id):
        raise PermissionDeniedError("You can only delete your own credentials.")
    if c["verification_status"] == "verified":
        raise ValidationError("Verified credentials cannot be deleted.")
    soft_delete(credential_id)
    write_audit(
        module="credential", action="deleted",
        entity_type="credential", entity_id=c["_id"],
        before_state={"title": c.get("title")},
        actor_id=ObjectId(lawyer_id),
    )


# ==================================================================
# Verification (admin)
# ==================================================================
def verify(
    *, credential_id: str, status: str, actor_id: str,
    rejection_reason: str | None = None,
) -> dict:
    if status not in ("verified", "rejected"):
        raise ValidationError("status must be verified or rejected.")
    if status == "rejected" and (not rejection_reason or len(rejection_reason) < 3):
        raise ValidationError("Rejection reason required (≥3 chars).")

    c = find_credential(credential_id)
    if not c:
        raise NotFoundError("Credential not found.")

    updated = set_verification(
        credential_id, status,
        verified_by=actor_id, rejection_reason=rejection_reason,
    )
    write_audit(
        module="credential", action=f"verification_{status}",
        entity_type="credential", entity_id=c["_id"],
        before_state={"status": c["verification_status"]},
        after_state={"status": status, "reason": rejection_reason},
        actor_id=ObjectId(actor_id),
    )

    # ★ NOTIFY LAWYER
    try:
        action_name = "credential_approved" if status == "verified" else "credential_rejected"
        trigger_activity_notification(
            actor_id=actor_id,
            recipient_id=c["lawyer_id"],
            action=action_name,
            entity_name=c["title"],
            extra_data={"reason": rejection_reason or ""}
        )
    except Exception:
        pass

    return _serialize(updated)


# ==================================================================
# Publications (unchanged)
# ==================================================================
def add_publication(*, lawyer_id: str, data: dict) -> dict:
    return create_publication(
        lawyer_id=lawyer_id,
        publication_type=data["publication_type"],
        title=data["title"],
        description=data.get("description"),
        url=data.get("url"),
        published_date=data.get("published_date"),
    )


def my_publications(*, lawyer_id: str) -> list[dict]:
    items = list_pubs(lawyer_id)
    for it in items:
        it["_id"] = str(it["_id"])
        it["lawyer_id"] = str(it["lawyer_id"])
    return items


# ==================================================================
# Public extras
# ==================================================================
def lawyer_public_profile_extra(*, lawyer_id: str) -> dict:
    """Combine credentials + publications for public lawyer profile."""
    creds = my_credentials(lawyer_id=lawyer_id)
    pubs = my_publications(lawyer_id=lawyer_id)

    # Only expose verified credentials publicly
    public_creds = [c for c in creds if c.get("verification_status") == "verified"]
    badges = sorted({c["credential_type"] for c in public_creds})

    return {
        "credentials": public_creds,
        "verification_badges": badges,
        "publications": pubs,
        "total_credentials": len(creds),
        "verified_count": len(public_creds),
    }

















# """Credential service — SRS FR-143 → FR-145."""

# from bson import ObjectId

# from core.audit import write_audit
# from core.exceptions import (
#     NotFoundError, ValidationError,
# )
# from core.logger import get_logger
# from models.lawyer_credential import (
#     create_credential, find_credential, list_for_lawyer, set_verification,
# )
# from models.lawyer_publication import create_publication, list_for_lawyer as list_pubs

# log = get_logger(__name__)


# def upload_credential(*, lawyer_id: str, data: dict) -> dict:
#     c = create_credential(
#         lawyer_id=lawyer_id,
#         credential_type=data["credential_type"],
#         title=data["title"],
#         issuing_institution=data["issuing_institution"],
#         issue_date=data.get("issue_date"),
#         expiry_date=data.get("expiry_date"),
#         document_url=data.get("document_url"),
#     )
#     write_audit(
#         module="credential", action="created",
#         entity_type="credential", entity_id=c["_id"],
#         after_state={"type": c["credential_type"], "title": c["title"]},
#         actor_id=ObjectId(lawyer_id),
#     )
#     return c


# def my_credentials(*, lawyer_id: str) -> list[dict]:
#     items = list_for_lawyer(lawyer_id)
#     for it in items:
#         it["_id"] = str(it["_id"])
#         it["lawyer_id"] = str(it["lawyer_id"])
#     return items


# def verify(*, credential_id: str, status: str, actor_id: str) -> dict:
#     if status not in ("verified", "rejected"):
#         raise ValidationError("status must be verified or rejected.")
#     c = find_credential(credential_id)
#     if not c:
#         raise NotFoundError("Credential not found.")
#     updated = set_verification(credential_id, status)
#     write_audit(
#         module="credential", action=f"verification_{status}",
#         entity_type="credential", entity_id=c["_id"],
#         before_state={"status": c["verification_status"]},
#         after_state={"status": status},
#         actor_id=ObjectId(actor_id),
#     )
#     return updated


# def add_publication(*, lawyer_id: str, data: dict) -> dict:
#     return create_publication(
#         lawyer_id=lawyer_id,
#         publication_type=data["publication_type"],
#         title=data["title"],
#         description=data.get("description"),
#         url=data.get("url"),
#         published_date=data.get("published_date"),
#     )


# def my_publications(*, lawyer_id: str) -> list[dict]:
#     items = list_pubs(lawyer_id)
#     for it in items:
#         it["_id"] = str(it["_id"])
#         it["lawyer_id"] = str(it["lawyer_id"])
#     return items


# def lawyer_public_profile_extra(*, lawyer_id: str) -> dict:
#     """Combine credentials + publications for the public lawyer profile (FR-112, FR-143)."""
#     creds = my_credentials(lawyer_id=lawyer_id)
#     pubs = my_publications(lawyer_id=lawyer_id)
#     verified = [c for c in creds if c.get("verification_status") == "verified"]
#     return {
#         "credentials": creds,
#         "verified_credentials": verified,
#         "verification_badges": [c["credential_type"] for c in verified],
#         "publications": pubs,
#     }