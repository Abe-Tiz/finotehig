"""
Document service — SRS §3.4 (FR-27 → FR-34).
"""

from __future__ import annotations

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from core.file_handler import allowed_file, delete_file, save_file
from core.logger import get_logger
from models.case import find_case,find_cases_by_ids
from models.document import (
    create_document,
    find_document,
    list_documents,
    soft_delete_document,
    bump_version,
)
from models.document_access_log import log_access, list_access_logs
from models.document_folder import create_folder, list_folders
from models.document_share import (
    find_share,
    revoke_share,
    share_document,
    shared_document_ids_for_user,
)
from models.document_version import create_version, list_versions
from models.user import find_by_email as find_user_by_email

log = get_logger(__name__)


# ==================================================================
# Folders
# ==================================================================
def create_doc_folder(*, owner_id: str, name: str, case_id=None, parent_folder_id=None) -> dict:
    if not name or len(name.strip()) < 1:
        raise ValidationError("Folder name is required.")
    return create_folder(
        owner_id=owner_id, name=name, case_id=case_id, parent_folder_id=parent_folder_id
    )


def get_doc_folders(*, owner_id: str, case_id=None) -> list[dict]:
    return list_folders(owner_id, case_id=case_id)


# ==================================================================
# Upload / Download
# ==================================================================
def upload_document(
    *,
    owner_id: str,
    file_obj,
    original_filename: str,
    case_id: str | None = None,
    folder_id: str | None = None,
    metadata_tags: list[str] | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> dict:
    if not allowed_file(original_filename):
        raise ValidationError("File type not allowed.")
    if case_id and not find_case(case_id):
        raise NotFoundError("Case not found.")

    try:
        stored = save_file(
            owner_id=owner_id, file_obj=file_obj,
            original_filename=original_filename, case_id=case_id,
        )
    except ValueError as e:
        raise ValidationError(str(e))

    doc = create_document(
        owner_id=owner_id,
        file_name=stored["file_name"],
        file_type=stored["file_type"],
        file_size_bytes=stored["file_size_bytes"],
        storage_url=stored["storage_url"],
        checksum=stored["checksum"],
        case_id=case_id,
        folder_id=folder_id,
        metadata_tags=metadata_tags or [],
        encryption_nonce=stored.get("encryption_nonce"), 
    )

    # Link to case timeline (FR-3)
    if case_id:
        from models.case_timeline_event import add_event
        add_event(
            case_id=case_id,
            event_type="document_uploaded",
            actor_id=owner_id,
            description=f"Document uploaded: {stored['file_name']}",
            metadata={"document_id": str(doc["_id"])},
        )

    log_access(
        document_id=doc["_id"],
        user_id=owner_id,
        action="view",
        ip_address=ip_address,
        user_agent=user_agent,
    )
    write_audit(
        module="document",
        action="uploaded",
        entity_type="document",
        entity_id=doc["_id"],
        after_state={"file_name": stored["file_name"], "case_id": str(case_id) if case_id else None},
        actor_id=ObjectId(owner_id),
    )
    return doc


def list_my_documents(*, actor_id: str, roles: list[str], case_id=None,
                      folder_id=None, tags=None, search=None) -> list[dict]:
    """
    Owner sees own docs; also sees docs shared with them.
    """
    shared_ids = shared_document_ids_for_user(actor_id) if "customer" in roles or "lawyer" in roles else []
    docs = list_documents(
        owner_id=actor_id, case_id=case_id,
        folder_id=folder_id, tags=tags, search=search,
    )
    if shared_ids:
        shared_docs = list_documents(accessible_ids=shared_ids)
        seen = {str(d["_id"]) for d in docs}
        docs.extend([d for d in shared_docs if str(d["_id"]) not in seen])
    return _attach_share_info(_attach_case_info(docs), actor_id)


def get_document(*, document_id: str, actor_id: str, roles: list[str],
                 action: str = "view", ip_address=None, user_agent=None) -> dict:
    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")

    if not _can_access(doc, actor_id, roles, action):
        raise PermissionDeniedError("You do not have access to this document.")

    log_access(
        document_id=doc["_id"], user_id=actor_id,
        action=action, ip_address=ip_address, user_agent=user_agent,
    )
    return _attach_share_info(_attach_case_info([doc]), actor_id)[0]


def download_document(*, document_id: str, actor_id: str, roles: list[str],
                      ip_address=None, user_agent=None) -> dict:

    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")

    if not _can_access(doc, actor_id, roles, action="download"):
        raise PermissionDeniedError("You do not have access to this document.")

    log_access(
        document_id=doc["_id"], user_id=actor_id,
        action="download", ip_address=ip_address, user_agent=user_agent,
    )

    write_audit(
        module="document",
        action="downloaded",
        entity_type="document",
        entity_id=doc["_id"],
        actor_id=ObjectId(actor_id),
    )

    return doc


# ==================================================================
# Versions — FR-31
# ==================================================================
def add_document_version(
    *,
    document_id: str,
    file_obj,
    original_filename: str,
    actor_id: str,
    roles: list[str],
    change_note: str | None = None,
) -> dict:
    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")
    if not _can_access(doc, actor_id, roles, action="edit"):
        raise PermissionDeniedError("You cannot modify this document.")

    try:
        stored = save_file(
            owner_id=str(doc["owner_id"]), file_obj=file_obj,
            original_filename=original_filename,
            case_id=str(doc["case_id"]) if doc.get("case_id") else None,
        )
    except ValueError as e:
        raise ValidationError(str(e))

    new_doc = bump_version(document_id) or doc
    create_version(
        document_id=document_id,
        version_number=new_doc["current_version"],
        storage_url=stored["storage_url"],
        uploaded_by=actor_id,
        file_size_bytes=stored["file_size_bytes"],
        checksum=stored["checksum"],
        change_note=change_note,
    )
    write_audit(
        module="document",
        action="version_added",
        entity_type="document",
        entity_id=doc["_id"],
        after_state={"version": new_doc["current_version"]},
        actor_id=ObjectId(actor_id),
    )
    return new_doc


def get_document_versions(*, document_id: str, actor_id: str, roles: list[str]) -> list[dict]:
    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")
    if not _can_access(doc, actor_id, roles, action="view"):
        raise PermissionDeniedError("Access denied.")
    return list_versions(document_id)

def share_document_with(
    *,
    document_id: str,
    permission: str,
    actor_id: str,
    roles: list[str],
    shared_with_user_id: str | None = None,
    email: str | None = None,
    expires_at=None,
) -> dict:
    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")
    if str(doc["owner_id"]) != str(actor_id) and "admin" not in roles:
        raise PermissionDeniedError("Only the owner can share this document.")

    # Normalise permission — accept "read" from the frontend
    if permission == "read":
        permission = "view"
    if permission not in ("view", "download", "edit"):
        raise ValidationError("permission must be read/view, download or edit.")

    # Resolve target user by id or email
    target_user_id = shared_with_user_id
    if not target_user_id:
        if not email:
            raise ValidationError("Either email or shared_with_user_id is required.")
        target = find_user_by_email(email)
        if not target:
            raise NotFoundError("No user found with that email.")
        target_user_id = str(target["_id"])

    # Prevent self-share
    if str(target_user_id) == str(actor_id):
        raise ValidationError("You cannot share a document with yourself.")

    share = share_document(
        document_id=document_id,
        shared_with_user_id=target_user_id,
        permission=permission,
        shared_by=actor_id,
        expires_at=expires_at,
    )
    write_audit(
        module="document",
        action="shared",
        entity_type="document",
        entity_id=doc["_id"],
        after_state={
            "shared_with": target_user_id,
            "email": email,
            "permission": permission,
        },
        actor_id=ObjectId(actor_id),
    )
    return share



def unshare_document(*, document_id: str, user_id: str, actor_id: str, roles: list[str]) -> None:
    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")
    if str(doc["owner_id"]) != str(actor_id) and "admin" not in roles:
        raise PermissionDeniedError("Only the owner can unshare this document.")
    revoke_share(document_id, user_id)
    write_audit(
        module="document",
        action="unshared",
        entity_type="document",
        entity_id=doc["_id"],
        before_state={"shared_with": user_id},
        actor_id=ObjectId(actor_id),
    )


# ==================================================================
# Delete
# ==================================================================
def remove_document(*, document_id: str, actor_id: str, roles: list[str]) -> None:
    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")
    if str(doc["owner_id"]) != str(actor_id) and "admin" not in roles:
        raise PermissionDeniedError("Only the owner can delete this document.")

    soft_delete_document(document_id)
    write_audit(
        module="document",
        action="deleted",
        entity_type="document",
        entity_id=doc["_id"],
        before_state={"file_name": doc["file_name"]},
        actor_id=ObjectId(actor_id),
    )


# ==================================================================
# Access log — FR-34
# ==================================================================
def get_access_logs(*, document_id: str, actor_id: str, roles: list[str]) -> list[dict]:
    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")
    if str(doc["owner_id"]) != str(actor_id) and "admin" not in roles:
        raise PermissionDeniedError("Only the owner can view access logs.")
    return list_access_logs(document_id)


def _attach_share_info(docs: list[dict], actor_id: str) -> list[dict]:
    """Add shared_with / shared_with_me / shared_by to each doc."""
    from models.document_share import list_shares_with_users, find_share
    from models.user import find_by_id as find_user_by_id

    actor_id = str(actor_id)

    for d in docs:
        owner_id = str(d.get("owner_id") or "")

        if owner_id == actor_id:
            d["shared_with_me"] = False
            d["shared_with"] = list_shares_with_users(d["_id"])
        else:
            share = find_share(d["_id"], actor_id)
            owner = find_user_by_id(owner_id) if owner_id else None
            d["shared_with_me"] = True
            d["shared_by"] = {
                "_id": owner_id,
                "email": (owner or {}).get("email"),
                "name": (owner or {}).get("full_name") or (owner or {}).get("name"),
            }
            d["my_permission"] = (share or {}).get("permission", "view")

    return docs


# ==================================================================
# Helpers
# ==================================================================
def _can_access(doc: dict, actor_id: str, roles: list[str], action: str) -> bool:
    if "admin" in roles:
        return True
    if str(doc["owner_id"]) == str(actor_id):
        return True
    share = find_share(doc["_id"], actor_id)
    if not share:
        return False
    if action == "edit" and share["permission"] != "edit":
        return False
    if action == "download" and share["permission"] not in ("download", "edit"):
        return False
    return True



def get_document_shares(*, document_id: str, actor_id: str, roles: list[str]) -> list[dict]:
    doc = find_document(document_id)
    if not doc:
        raise NotFoundError("Document not found.")
    if str(doc["owner_id"]) != str(actor_id) and "admin" not in roles:
        raise PermissionDeniedError("Only the owner can view shares.")

    from models.document_share import list_shares as list_share_records
    from models.user import find_by_id as find_user_by_id

    records = list_share_records(document_id)
    out = []
    for r in records:
        u = find_user_by_id(str(r["shared_with_user_id"])) if r.get("shared_with_user_id") else None
        out.append({
            "_id": str(r["_id"]),
            "user_id": {
                "_id": str(u["_id"]) if u else None,
                "email": u["email"] if u else None,
                "name": u.get("full_name") if u else None,
            },
            "permission": r["permission"],
            "expires_at": r.get("expires_at"),
        })
    return out



def delete_doc_folder(*, folder_id: str, actor_id: str, roles: list[str]) -> None:
    from models.document_folder import (
        find_folder, has_children, has_documents, soft_delete_folder,
    )

    folder = find_folder(folder_id)
    if not folder:
        raise NotFoundError("Folder not found.")

    if str(folder["owner_id"]) != str(actor_id) and "admin" not in roles:
        raise PermissionDeniedError("Only the owner can delete this folder.")

    if has_children(folder_id):
        raise ValidationError(
            "Cannot delete a folder that contains subfolders. "
            "Delete or move them first."
        )

    if has_documents(folder_id):
        raise ValidationError(
            "Cannot delete a folder that still contains documents. "
            "Move or delete them first."
        )

    soft_delete_folder(folder_id, deleted_by=actor_id)

    write_audit(
        module="document",
        action="folder_deleted",
        entity_type="document_folder",
        entity_id=folder["_id"],
        before_state={"name": folder.get("name")},
        actor_id=ObjectId(actor_id),
    )


def _attach_case_info(docs: list[dict]) -> list[dict]:
    """Embed {title, case_number} on each doc that has a case_id."""
    case_ids = {str(d["case_id"]) for d in docs if d.get("case_id")}
    if not case_ids:
        return docs

    cases = find_cases_by_ids(list(case_ids))
    by_id = {str(c["_id"]): c for c in cases}

    for d in docs:
        cid = d.get("case_id")
        if not cid:
            continue
        c = by_id.get(str(cid))
        if not c:
            d["case"] = None
            continue
        d["case"] = {
            "_id": str(c["_id"]),
            "title": c.get("title"),
            "case_number": c.get("case_number"),
        }

    return docs