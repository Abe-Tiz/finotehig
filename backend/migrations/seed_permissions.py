"""
Seed all permissions — Phases 1–5.
Idempotent — safe to re-run. Only inserts new codes.

NOTE: eventlet.monkey_patch() removes select.poll, which PyMongo needs.
We restore the real select module before importing anything that uses it.
"""

# --- eventlet compatibility shim (must come before other imports) ---
import eventlet
eventlet.monkey_patch()

import os
import sys
import eventlet.patcher

# Restore the *real* stdlib `select` (eventlet's patched version lacks poll).
_real_select = eventlet.patcher.original("select")
sys.modules["select"] = _real_select

# Also restore submodules that pymongo/ssl may touch.
for _sub in ("selectors",):
    try:
        sys.modules[_sub] = eventlet.patcher.original(_sub)
    except Exception:
        pass
# --- end shim ---

from core.collections import Collections
from core.database import MongoDB, get_collection
from models.base import utcnow


# (code, module, action, description)
PERMISSIONS: list[tuple[str, str, str, str]] = [
    # ============================================================
    # Phase 1 — Foundation
    # ============================================================
    # Users (SRS §3.7)
    ("user.create",  "user",  "create",  "Create users"),
    ("user.read",    "user",  "read",    "Read users"),
    ("user.update",  "user",  "update",  "Update users"),
    ("user.delete",  "user",  "delete",  "Delete/deactivate users"),
    ("user.suspend", "user",  "approve", "Suspend or reactivate users"),

    # Roles & permissions (SRS §3.8)
    ("role.create", "role", "create",  "Create roles"),
    ("role.read",   "role", "read",    "Read roles"),
    ("role.update", "role", "update",  "Update roles & permissions"),
    ("role.delete", "role", "delete",  "Delete custom roles"),
    ("role.assign", "role", "approve", "Assign roles to users"),

    # Settings (SRS §3.9)
    ("setting.read",   "setting", "read",   "Read platform settings"),
    ("setting.update", "setting", "update", "Update platform settings"),

    # Payment toggle (SRS FR-83 → FR-89)
    ("payment_toggle.read",   "payment_toggle", "read",   "Read payment toggle state"),
    ("payment_toggle.update", "payment_toggle", "update", "Toggle payments ON/OFF"),
    

    # Audit (SRS NFR-12)
    ("audit.read", "audit", "read", "Read audit logs"),
    ("report.read", "report", "read", "Generate and export aggregate system reports"),

    # KYC (SRS FR-62)
    ("kyc.read",    "kyc", "read",    "Read KYC records"),
    ("kyc.approve", "kyc", "approve", "Approve KYC"),
    ("kyc.reject",  "kyc", "approve", "Reject KYC"),

    # ============================================================
    # Phase 2 — Core Legal
    # ============================================================
    # Case (SRS §3.1)
    ("case.create", "case", "create", "Create cases"),
    ("case.read",   "case", "read",   "Read cases"),
    ("case.update", "case", "update", "Update cases, notes & status"),
    ("case.delete", "case", "delete", "Delete cases"),

    # Appointment (SRS §3.2)
    ("appointment.create", "appointment", "create", "Create appointments & availability"),
    ("appointment.read",   "appointment", "read",   "Read appointments"),
    ("appointment.update", "appointment", "update", "Update/reschedule/cancel appointments"),
    ("appointment.delete", "appointment", "delete", "Delete appointments"),

    # Document (SRS §3.4)
    ("document.create", "document", "create", "Upload documents"),
    ("document.read",   "document", "read",   "Read/download documents"),
    ("document.update", "document", "update", "Update documents & shares"),
    ("document.delete", "document", "delete", "Delete documents"),

    # ============================================================
    # Phase 3 — Engagement
    # ============================================================
    # Consultation (SRS §3.3)
    ("consultation.create", "consultation", "create", "Request consultations"),
    ("consultation.read",   "consultation", "read",   "Read consultations & messages"),
    ("consultation.update", "consultation", "update", "Accept/decline/complete/cancel consultations"),
    ("consultation.delete", "consultation", "delete", "Delete consultations"),

    # Lawyer profile (SRS §3.11)
    ("lawyer.profile.read",   "lawyer", "read",   "Read lawyer profiles"),
    ("lawyer.profile.update", "lawyer", "update", "Create/update own lawyer profile"),
    ("lawyer.verify",         "lawyer", "approve", "Verify lawyer credentials"),

    # Customer profile
    ("customer.profile.read",   "customer", "read",   "Read customer profiles"),
    ("customer.profile.update", "customer", "update", "Create/update own customer profile"),

    # Search (SRS §3.11)
    ("search.lawyers", "search", "read", "Search lawyers (by name, location, specialty)"),

    # ============================================================
    # Cross-cutting — Notifications (FR-134, FR-135, FR-136)
    # ============================================================
    ("notification.read",   "notification", "read",   "Read own notifications"),
    ("notification.update", "notification", "update", "Mark notifications read"),
    ("notification.send",   "notification", "create", "Send notifications (admin)"),
    ("notification.template.read",   "notification", "read",   "Read notification templates"),
    ("notification.template.update", "notification", "update", "Edit notification templates"),

    # Optional — lawyer credential verification (FR-61/FR-144)
    ("lawyer.credential.verify", "lawyer", "approve", "Verify lawyer credentials"),

    # ---------- Audit read for support ----------
    ("audit.read", "audit", "read", "Read audit logs"),

        # ---------- Permission management (FR-68) ----------
    ("permission.create", "permission", "create", "Create custom permissions"),
    ("permission.read",   "permission", "read",   "Read permissions"),
    ("permission.update", "permission", "update", "Update permissions"),
    ("permission.delete", "permission", "delete", "Delete custom permissions"),

        # ---------- Phase 4 — Money ----------
    ("invoice.create",  "invoice", "create", "Create invoices"),
    ("invoice.read",    "invoice", "read",   "Read invoices"),
    ("invoice.update",  "invoice", "update", "Update draft invoices"),
    ("invoice.void",    "invoice", "delete", "Void unpaid invoices"),

    ("payment.create",  "payment", "create", "Initiate payments"),
    ("payment.read",    "payment", "read",   "Read payments"),
    ("payment.refund",  "payment", "approve", "Approve/reject refunds"),

    ("wallet.read",     "wallet",  "read",   "Read wallets"),
    ("wallet.topup",    "wallet",  "create", "Top up wallet"),
    ("wallet.adjust",   "wallet",  "configure", "Admin wallet adjustment"),
    ("wallet.freeze",   "wallet",  "configure", "Freeze/unfreeze wallet"),

    # Withdrawals
    ("withdrawal.create",  "withdrawal", "create",  "Request withdrawal"),
    ("withdrawal.read",    "withdrawal", "read",    "Read withdrawals"),
    ("withdrawal.approve", "withdrawal", "approve", "Approve withdrawals"),
    ("withdrawal.reject",  "withdrawal", "reject",  "Reject withdrawals"),  

    # Refunds
    ("refund.create",  "refund", "create",  "Request refunds"),
    ("refund.read",    "refund", "read",    "Read refunds"),                
    ("refund.approve", "refund", "approve", "Approve refunds"),
    ("refund.reject",  "refund", "reject",  "Reject refunds"),    

   
    # ---------- Loyalty (Phase 5) ----------
    ("loyalty.read",   "loyalty", "read",      "Read loyalty profile & history"),
    ("loyalty.earn",   "loyalty", "create",    "Award loyalty points"),
    ("loyalty.redeem", "loyalty", "update",    "Redeem loyalty points"),
    ("loyalty.config", "loyalty", "configure", "Configure loyalty rules & tiers"),

    # ---------- Ratings (Phase 5) ----------
    ("rating.create",   "rating", "create",   "Submit a rating"),
    ("rating.read",     "rating", "read",     "Read ratings"),
    ("rating.update",   "rating", "update",   "Edit own rating"),
    ("rating.moderate", "rating", "moderate", "Moderate/remove reviews"),
    ("rating.reply",    "rating", "create",   "Reply to a review"),
    ("rating.report",   "rating", "create",   "Report abusive reviews"),

        # ---------- Notifications (Phase 5) ----------
    ("notification.read",      "notification", "read",      "Read notifications"),
    ("notification.update",    "notification", "update",    "Mark read"),
    ("notification.configure", "notification", "configure", "Configure templates"),

        # ---------- Events (Phase 5) ----------
    ("event.create",   "event", "create", "Create events"),
    ("event.read",     "event", "read",   "Read events"),
    ("event.update",   "event", "update", "Update/publish events"),
    ("event.delete",   "event", "delete", "Delete events"),
    ("event.register", "event", "create", "Register for events"),

    # ---------- Media / Podcasts (Phase 5) ----------
    ("media.create",   "media", "create", "Upload media"),
    ("media.read",     "media", "read",   "Read media"),
    ("media.update",   "media", "update", "Update/publish media"),
    ("media.delete",   "media", "delete", "Delete media"),
    ("media.bookmark", "media", "create", "Bookmark media"),
    ("media.category.create", "media", "create", "Create media categories"),
    ("media.category.update", "media", "update", "Update media categories"),
    ("media.category.delete", "media", "delete", "Delete media categories"),

    # ---------- Courses (Phase 5A) ----------
    ("course.create", "course", "create", "Create courses"),
    ("course.read",   "course", "read",   "Read courses"),
    ("course.update", "course", "update", "Update courses"),
    ("course.delete", "course", "delete", "Delete courses"),
    ("course.enroll", "course", "create", "Enroll in courses"),

    # ---------- Credentials (Phase 5) ----------
    ("credential.create", "credential", "create", "Upload credentials"),
    ("credential.read",   "credential", "read",   "Read credentials"),
    ("credential.update", "credential", "update", "Update credentials"),
    ("credential.verify", "credential", "approve", "Verify credentials"),
    ("publication.create", "publication", "create", "Add publications"),
    ("publication.read",   "publication", "read",   "Read publications"),

        # ---------- Service offerings (Phase 5) ----------
    ("service_offering.create", "service_offering", "create", "Create service offerings"),
    ("service_offering.read",   "service_offering", "read",   "Read service offerings"),
    ("service_offering.update", "service_offering", "update", "Update service offerings"),
    ("service_offering.delete", "service_offering", "delete", "Delete service offerings"),
    ("service_request.create",  "service_request",  "create", "Request a service"),
    ("service_request.read",    "service_request",  "read",   "Read service requests"),
    ("service_request.update",  "service_request",  "update", "Update service requests"),


    # ---------- Phase 5B — AI / RAG (FR-154 → FR-158) ----------
    ("ai.analyze", "ai", "create",  "Run document analysis"),
    ("ai.ask",     "ai", "read",    "Ask grounded questions (RAG)"),
    ("ai.ingest",  "ai", "create",  "Ingest text for AI indexing"),
    ("ai.read",    "ai", "read",    "Read AI analysis outputs"),
    ("ai.verify",  "ai", "approve", "Human-verify AI output (FR-158)"),
    ("ai.draft",   "ai", "create",  "Generate AI drafts"),
    ("admin.ai.manage", "ai", "configure", "Manage AI modules & configurations"),
]


def run() -> None:
    coll = get_collection(Collections.PERMISSIONS)
    inserted = 0
    skipped = 0
    now = utcnow()

    for code, module, action, description in PERMISSIONS:
        if coll.find_one({"code": code}):
            skipped += 1
            continue
        coll.insert_one({
            "code": code,
            "module": module,
            "action": action,
            "description": description,
            "created_at": now,
        })
        inserted += 1

    total = coll.count_documents({})
    print(f"✅ Permissions seeded: +{inserted} new, {skipped} already existed, total {total}")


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
