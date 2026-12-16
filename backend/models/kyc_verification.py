"""KYC verification records — SRS FR-62, FR-55."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

KYC_STATUSES = ("pending", "approved", "rejected")
DOCUMENT_TYPES = (
    "national_id",
    "fayda_id",
    "kebele_id",
    "passport",
    "driver_license",
    "yellow_card",
    "commercial_reg",
    "tin_certificate",
)


def kyc_col():
    return get_collection(Collections.KYC_VERIFICATIONS)


def create_kyc(
    *,
    user_id,
    document_type: str,
    document_number: str,
    document_front_url: str,
    document_back_url: str | None = None,
    selfie_url: str | None = None,
    license_document_url: str | None = None,
    poa_document_url: str | None = None,
    commercial_reg_document_url: str | None = None,
    tax_clearance_url: str | None = None,
    insurance_document_url: str | None = None,
    user_type: str | None = None,
    first_name: str | None = None,
    father_name: str | None = None,
    grandfather_name: str | None = None,
    nationality: str | None = "ET",
    license_number: str | None = None,
    license_level: str | None = None,
    advocate_type: str | None = None,
    license_expiry_date: str | None = None,
    bar_association: str | None = None,
    efaa_membership_number: str | None = None,
    insurance_policy_number: str | None = None,
    insurance_provider: str | None = None,
    disciplinary_cleared: bool | None = True,
    fayda_consent: bool | None = False,
    tin_number: str | None = None,
    date_of_birth: str | None = None,
    address: str | None = None,
    company_name: str | None = None,
    entity_type: str | None = None,
    poa_number: str | None = None,
    is_pep: bool | None = False,
    pep_category: str | None = None,
    pep_details: str | None = None,
    ubo_declaration: str | None = None,
    source_of_funds: str | None = None,
    provider_reference: str | None = None,
) -> dict:
    if document_type not in DOCUMENT_TYPES:
        raise ValueError(f"Invalid document_type: {document_type}")

    # Build three-part full name according to Ethiopian naming convention
    full_name_parts = [p for p in (first_name, father_name, grandfather_name) if p]
    computed_full_name = " ".join(full_name_parts) if full_name_parts else None

    doc = {
        "_id": new_object_id(),
        "user_id": ObjectId(str(user_id)),
        "document_type": document_type,
        "document_number": document_number,
        "document_front_url": document_front_url,
        "document_back_url": document_back_url,
        "selfie_url": selfie_url,
        "license_document_url": license_document_url,
        "poa_document_url": poa_document_url,
        "commercial_reg_document_url": commercial_reg_document_url,
        "tax_clearance_url": tax_clearance_url,
        "insurance_document_url": insurance_document_url,
        "user_type": user_type,
        "first_name": first_name,
        "father_name": father_name,
        "grandfather_name": grandfather_name,
        "full_name": computed_full_name,
        "nationality": nationality,
        "license_number": license_number,
        "license_level": license_level,
        "advocate_type": advocate_type,
        "license_expiry_date": license_expiry_date,
        "bar_association": bar_association,
        "efaa_membership_number": efaa_membership_number,
        "insurance_policy_number": insurance_policy_number,
        "insurance_provider": insurance_provider,
        "disciplinary_cleared": bool(disciplinary_cleared),
        "fayda_consent": bool(fayda_consent),
        "tin_number": tin_number,
        "date_of_birth": date_of_birth,
        "address": address,
        "company_name": company_name,
        "entity_type": entity_type,
        "poa_number": poa_number,
        "is_pep": bool(is_pep),
        "pep_category": pep_category,
        "pep_details": pep_details,
        "ubo_declaration": ubo_declaration,
        "source_of_funds": source_of_funds,
        "status": "pending",
        "rejection_reason": None,
        "verified_by": None,
        "verified_at": None,
        "provider_reference": provider_reference,
        "created_at": utcnow(),
    }
    kyc_col().insert_one(doc)
    return doc


def approve_kyc(*, kyc_id, verified_by, tier: int = 1) -> dict | None:
    kyc_col().update_one(
        {"_id": ObjectId(str(kyc_id))},
        {
            "$set": {
                "status": "approved",
                "verified_by": ObjectId(str(verified_by)),
                "verified_at": utcnow(),
            }
        },
    )
    # reflect on user
    doc = kyc_col().find_one({"_id": ObjectId(str(kyc_id))})
    if doc:
        user_updates = {
            "kyc_status": "approved",
            "is_verified": True,
            "kyc_tier": tier,
            "kyc_verified_at": utcnow(),
            "updated_at": utcnow(),
        }
        if doc.get("full_name"):
            user_updates["full_name"] = doc["full_name"]
        if doc.get("license_number"):
            user_updates["license_number"] = doc["license_number"]
        if doc.get("tin_number"):
            user_updates["tin_number"] = doc["tin_number"]
        if doc.get("license_level"):
            user_updates["license_level"] = doc["license_level"]
        if doc.get("advocate_type"):
            user_updates["advocate_type"] = doc["advocate_type"]
        if doc.get("license_expiry_date"):
            user_updates["license_expiry_date"] = doc["license_expiry_date"]
        if doc.get("efaa_membership_number"):
            user_updates["efaa_membership_number"] = doc["efaa_membership_number"]
        if doc.get("insurance_policy_number"):
            user_updates["insurance_policy_number"] = doc["insurance_policy_number"]
        if doc.get("insurance_provider"):
            user_updates["insurance_provider"] = doc["insurance_provider"]
        if doc.get("entity_type"):
            user_updates["entity_type"] = doc["entity_type"]
        if "is_pep" in doc:
            user_updates["is_pep"] = doc["is_pep"]

        get_collection(Collections.USERS).update_one(
            {"_id": doc["user_id"]},
            {"$set": user_updates},
        )
    return doc


def reject_kyc(*, kyc_id, verified_by, reason: str) -> dict | None:
    kyc_col().update_one(
        {"_id": ObjectId(str(kyc_id))},
        {
            "$set": {
                "status": "rejected",
                "rejection_reason": reason,
                "verified_by": ObjectId(str(verified_by)),
                "verified_at": utcnow(),
            }
        },
    )
    doc = kyc_col().find_one({"_id": ObjectId(str(kyc_id))})
    if doc:
        get_collection(Collections.USERS).update_one(
            {"_id": doc["user_id"]},
            {"$set": {"kyc_status": "rejected", "updated_at": utcnow()}},
        )
    return doc