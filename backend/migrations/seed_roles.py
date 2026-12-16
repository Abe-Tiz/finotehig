"""
Seed default roles with full permission sets — Phases 1–5.
Idempotent.
"""

# --- eventlet compatibility shim (must come before other imports) ---
import eventlet
eventlet.monkey_patch()

import os
import sys
import eventlet.patcher

_real_select = eventlet.patcher.original("select")
sys.modules["select"] = _real_select

for _sub in ("selectors",):
    try:
        sys.modules[_sub] = eventlet.patcher.original(_sub)
    except Exception:
        pass
# --- end shim ---

from core.collections import Collections
from core.database import MongoDB, get_collection
from models.base import utcnow


DEFAULT_ROLES = [
    # ============================================================
    # Administrator — wildcard grants everything in the DB
    # ============================================================
    {
        "name": "Administrator",
        "slug": "admin",
        "description": "Full platform administrator",
        "is_default": True,
        "is_system": True,
        "permissions": ["*"],
    },

    # ============================================================
    # Lawyer
    # ============================================================
    {
        "name": "Lawyer",
        "slug": "lawyer",
        "description": "Legal professional",
        "is_default": True,
        "is_system": True,
        "permissions": [
            # Phase 2 — Core Legal
            "case.create", "case.read", "case.update", "case.delete",
            "appointment.create", "appointment.read", "appointment.update", "appointment.delete",
            "document.create", "document.read", "document.update", "document.delete",

            # Phase 3 — Engagement
            "consultation.create", "consultation.read", "consultation.update",
            "lawyer.profile.read", "lawyer.profile.update",
            "search.lawyers",

            # Phase 4 — Money
            "invoice.create", "invoice.read", "invoice.update", "invoice.void",
            "payment.create", "payment.read",
            "wallet.read",
            # "withdrawal.create", "withdrawal.read",

             # Lawyer can create and read, but NOT approve/reject
            "withdrawal.create", "withdrawal.read","withdrawal.approve","withdrawal.reject",
            "refund.create", "refund.read","refund.approve","refund.reject",

            # Phase 5 — Growth
            "loyalty.read", "loyalty.redeem",
            "rating.read", "rating.reply",
            "event.create", "event.read", "event.update", "event.register",
            "media.create", "media.read", "media.update", "media.bookmark",
            "course.create", "course.read", "course.enroll","course.update",
            "credential.create", "credential.read", "credential.update",
            "publication.create", "publication.read",
            "service_offering.create", "service_offering.read", "service_offering.update",
            "service_request.read", "service_request.update",
            "notification.read", "notification.update",
            "ai.analyze",
            "ai.ask", 
            "ai.read", 
            "ai.verify", 
            "ai.draft", 
            "ai.ingest",
        ],
    },

    # ============================================================
    # Customer
    # ============================================================
    {
        "name": "Customer",
        "slug": "customer",
        "description": "Citizen / client",
        "is_default": True,
        "is_system": True,
        "permissions": [
            # Phase 2 — Core Legal (customer-facing subset)
            "case.read",
            "appointment.create", "appointment.read", "appointment.update",
            "document.create", "document.read", "document.update",

            # Phase 3 — Engagement
            "consultation.create", "consultation.read", "consultation.update",
            "customer.profile.read", "customer.profile.update",
            "search.lawyers",

            # Phase 4 — Money
            "invoice.create", "invoice.read",
            "payment.create", "payment.read",
            "wallet.read", "wallet.topup",
            "refund.create",

            # Phase 5 — Growth
            "loyalty.read", "loyalty.redeem",
            "rating.create", "rating.read", "rating.update", "rating.report",
            "event.read", "event.register",
            "media.read", "media.bookmark",
            "course.read", "course.enroll",
            "service_offering.read",
            "service_request.create",
            "service_request.read",
            "notification.read", 
            "notification.update",
            "ai.ask", 
            "ai.read",
        ],
    },

    # ============================================================
    # Support Agent — read + moderate
    # ============================================================
    {
        "name": "Support Agent",
        "slug": "support",
        "description": "Customer support & moderation",
        "is_default": True,
        "is_system": True,
        "permissions": [
            # Phase 1 — Foundation
            "user.read",
            "role.read",
            "setting.read",
            "audit.read",
            "kyc.read",

            # Phase 2 — Core Legal
            "case.read",
            "appointment.read",
            "document.read",

            # Phase 3 — Engagement
            "consultation.read",
            "lawyer.profile.read",
            "customer.profile.read",
            "search.lawyers",

            # Phase 4 — Money
            "invoice.read",
            "payment.read",
            "wallet.read",
            "withdrawal.read",
            "refund.create",   # can request, not approve

            # Phase 5 — Growth
            "loyalty.read",
            "rating.read", "rating.moderate",
            "event.read",
            "media.read",
            "course.read",
            "credential.read",
            "publication.read",
            "service_offering.read",
            "service_request.read",
            "notification.read", "notification.update",
            "ai.read",
        ],
    },
]


# ================================================================
# Helpers
# ================================================================
def _grant_permissions(rp_col, perms_col, role_id, permission_codes, now):
    """
    Grant listed permissions.
    - `["*"]` → all permissions currently in the DB
    - otherwise → the exact code list
    Returns (newly_granted, total_for_role).
    """
    if permission_codes == ["*"]:
        perms = list(perms_col.find({}, {"_id": 1, "code": 1}))
    else:
        perms = list(
            perms_col.find({"code": {"$in": permission_codes}}, {"_id": 1, "code": 1})
        )

    granted = 0
    for p in perms:
        res = rp_col.update_one(
            {"role_id": role_id, "permission_id": p["_id"]},
            {
                "$setOnInsert": {
                    "role_id": role_id,
                    "permission_id": p["_id"],
                    "granted_at": now,
                    "granted_by": role_id,  # system
                }
            },
            upsert=True,
        )
        if res.upserted_id:
            granted += 1

    total = rp_col.count_documents({"role_id": role_id})
    return granted, total


def _warn_missing(perms_col, role_slug: str, permission_codes: list[str]) -> None:
    """Warn if any listed permission code doesn't exist in DB."""
    if permission_codes == ["*"]:
        return
    existing = {
        p["code"]
        for p in perms_col.find({"code": {"$in": permission_codes}}, {"code": 1})
    }
    missing = sorted(set(permission_codes) - existing)
    if missing:
        print(f"   ⚠️  Role '{role_slug}' references {len(missing)} unknown permission(s):")
        for m in missing[:10]:
            print(f"      - {m}")
        if len(missing) > 10:
            print(f"      ... and {len(missing) - 10} more")


# ================================================================
# Main
# ================================================================
def run() -> None:
    roles_col = get_collection(Collections.ROLES)
    rp_col = get_collection(Collections.ROLE_PERMISSIONS)
    perms_col = get_collection(Collections.PERMISSIONS)
    now = utcnow()

    total_new = 0

    for role in DEFAULT_ROLES:
        existing = roles_col.find_one({"slug": role["slug"]})
        if existing:
            role_id = existing["_id"]
            created = False
        else:
            doc = {
                "name": role["name"],
                "slug": role["slug"],
                "description": role["description"],
                "is_default": role["is_default"],
                "is_system": role["is_system"],
                "parent_role_id": None,
                "created_at": now,
                "updated_at": None,
                "deleted_at": None,
            }
            role_id = roles_col.insert_one(doc).inserted_id
            created = True

        # Warn about missing permission codes (helps catch typos)
        _warn_missing(perms_col, role["slug"], role["permissions"])

        new, total = _grant_permissions(
            rp_col, perms_col, role_id, role["permissions"], now
        )
        total_new += new
        tag = "created" if created else "regranted"
        print(
            f"✅ Role '{role['slug']}' {tag}: "
            f"+{new} new permissions, total {total}"
        )

    print(f"\n📊 Total new grants: {total_new}")


if __name__ == "__main__":
    from dotenv import load_dotenv
    from pathlib import Path
    backend_dir = Path(__file__).resolve().parents[1]
    load_dotenv(backend_dir / ".env")
    load_dotenv(backend_dir.parent / ".env")
    uri = os.getenv("MONGO_URI")
    if not uri:
        raise SystemExit("MONGO_URI is not set.")
    MongoDB.init(uri=uri, db_name=os.getenv("MONGO_DB_NAME", "catchy_finote_hig"))
    run()
