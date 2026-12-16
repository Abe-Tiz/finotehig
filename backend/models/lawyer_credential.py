# """Lawyer credentials — SRS FR-143 → FR-145."""

# from bson import ObjectId

# from core.collections import Collections
# from core.database import get_collection
# from models.base import new_object_id, utcnow

# CRED_TYPES = ("degree", "license", "specialization", "cle")
# VERIFY_STATUSES = ("pending", "verified", "rejected")


# def credentials_col():
#     return get_collection(Collections.LAWYER_CREDENTIALS)


# def create_credential(
#     *, lawyer_id, credential_type: str, title: str,
#     issuing_institution: str,
#     issue_date=None, expiry_date=None, document_url: str | None = None,
# ) -> dict:
#     if credential_type not in CRED_TYPES:
#         raise ValueError("Invalid credential_type.")
#     doc = {
#         "_id": new_object_id(),
#         "lawyer_id": ObjectId(str(lawyer_id)),
#         "credential_type": credential_type,
#         "title": title.strip(),
#         "issuing_institution": issuing_institution,
#         "issue_date": issue_date,
#         "expiry_date": expiry_date,
#         "document_url": document_url,
#         "verification_status": "pending",
#         "created_at": utcnow(),
#     }
#     credentials_col().insert_one(doc)
#     return doc


# def find_credential(cid) -> dict | None:
#     return credentials_col().find_one({"_id": ObjectId(str(cid))})


# def list_for_lawyer(lawyer_id) -> list[dict]:
#     return list(credentials_col().find({"lawyer_id": ObjectId(str(lawyer_id))})
#                 .sort("created_at", -1))


# def set_verification(cid, status: str) -> dict | None:
#     if status not in VERIFY_STATUSES:
#         raise ValueError("Invalid status.")
#     credentials_col().update_one(
#         {"_id": ObjectId(str(cid))}, {"$set": {"verification_status": status}},
#     )
#     return find_credential(cid)





"""
Lawyer credentials — SRS FR-143 → FR-145.

Two storage modes:
- "upload": file stored encrypted (AES-256-GCM), `document_id` points to `documents` collection
- "link": external URL (Credly / LinkedIn / Coursera etc.), `external_url` holds the address
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

CRED_TYPES = ("degree", "license", "specialization", "cle")
VERIFY_STATUSES = ("pending", "verified", "rejected")

STORAGE_MODES = ("upload", "link")

EXTERNAL_SOURCES = (
    "credly", "linkedin", "coursera", "edx", "udemy",
    "university", "bar_association", "other",
)


def credentials_col():
    return get_collection(Collections.LAWYER_CREDENTIALS)


def create_credential(
    *,
    lawyer_id,
    credential_type: str,
    title: str,
    issuing_institution: str,
    storage_mode: str = "upload",
    # Upload mode
    document_id=None,
    # Link mode
    external_url: str | None = None,
    external_source: str | None = None,
    # Metadata
    issue_date=None,
    expiry_date=None,
    credential_id_external: str | None = None,
) -> dict:
    if credential_type not in CRED_TYPES:
        raise ValueError("Invalid credential_type.")
    if storage_mode not in STORAGE_MODES:
        raise ValueError("Invalid storage_mode.")

    if storage_mode == "upload":
        if not document_id:
            raise ValueError("document_id required for storage_mode=upload")
    elif storage_mode == "link":
        if not external_url:
            raise ValueError("external_url required for storage_mode=link")
        if external_source and external_source not in EXTERNAL_SOURCES:
            raise ValueError("Invalid external_source.")

    doc = {
        "_id": new_object_id(),
        "lawyer_id": ObjectId(str(lawyer_id)),
        "credential_type": credential_type,
        "title": title.strip(),
        "issuing_institution": issuing_institution.strip(),
        "storage_mode": storage_mode,
        "document_id": ObjectId(str(document_id)) if document_id else None,
        "external_url": external_url,
        "external_source": external_source,
        "credential_id_external": credential_id_external,
        "issue_date": issue_date,
        "expiry_date": expiry_date,
        "verification_status": "pending",
        "verified_by": None,
        "verified_at": None,
        "rejection_reason": None,
        "created_at": utcnow(),
        "updated_at": utcnow(),
    }
    credentials_col().insert_one(doc)
    return doc


def find_credential(cid) -> dict | None:
    return credentials_col().find_one({"_id": ObjectId(str(cid))})


def list_for_lawyer(lawyer_id) -> list[dict]:
    return list(credentials_col().find({"lawyer_id": ObjectId(str(lawyer_id))})
                .sort("created_at", -1))


def set_verification(
    cid, status: str, *, verified_by=None, rejection_reason: str | None = None,
) -> dict | None:
    if status not in VERIFY_STATUSES:
        raise ValueError("Invalid status.")
    update: dict = {
        "verification_status": status,
        "updated_at": utcnow(),
    }
    if status == "verified":
        update["verified_by"] = ObjectId(str(verified_by)) if verified_by else None
        update["verified_at"] = utcnow()
        update["rejection_reason"] = None
    elif status == "rejected":
        update["verified_by"] = ObjectId(str(verified_by)) if verified_by else None
        update["verified_at"] = utcnow()
        update["rejection_reason"] = rejection_reason

    credentials_col().update_one({"_id": ObjectId(str(cid))}, {"$set": update})
    return find_credential(cid)


def update_credential(cid, updates: dict) -> dict | None:
    updates = dict(updates)
    updates.pop("_id", None)
    updates["updated_at"] = utcnow()
    credentials_col().update_one({"_id": ObjectId(str(cid))}, {"$set": updates})
    return find_credential(cid)


def soft_delete(cid) -> None:
    credentials_col().delete_one({"_id": ObjectId(str(cid))})