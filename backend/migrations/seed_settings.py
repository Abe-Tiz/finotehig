"""
Seed default platform settings — SRS §3.9 (FR-75 → FR-83).
Idempotent — inserts only if key missing.
"""

import os
from dotenv import load_dotenv
from core.collections import Collections
from core.database import MongoDB, get_collection
from models.base import utcnow

load_dotenv()

DEFAULT_SETTINGS = [
    # ---------- Branding ----------
    {"key": "app_name", "value": "Catchy Finote-hig", "category": "branding", "data_type": "string", "description": "Platform name displayed in the public website header and footer."},
    {"key": "contact_email", "value": "hello@catchyfinote.com", "category": "branding", "data_type": "string", "description": "Public support email displayed on the contact page and website footer."},
    {"key": "contact_phone", "value": "", "category": "branding", "data_type": "string", "description": "Optional public support phone number."},
    {"key": "address", "value": "", "category": "branding", "data_type": "string", "description": "Optional public office address."},
    {"key": "social_facebook", "value": "", "category": "branding", "data_type": "string", "description": "Facebook profile URL shown in public social links."},
    {"key": "social_twitter", "value": "", "category": "branding", "data_type": "string", "description": "X/Twitter profile URL shown in public social links."},
    {"key": "social_linkedin", "value": "", "category": "branding", "data_type": "string", "description": "LinkedIn profile URL shown in public social links."},
    {"key": "social_youtube", "value": "", "category": "branding", "data_type": "string", "description": "YouTube profile URL shown in public social links."},
    {"key": "default_language", "value": "en", "category": "branding", "data_type": "string", "description": "Default language used by public configuration when no visitor preference exists."},
    {"key": "supported_languages", "value": ["en", "am"], "category": "branding", "data_type": "json", "description": "Languages available in the public interface."},

    # ---------- Payment Toggle (FR-83) ----------
    {"key": "payment_toggle:global", "value": False, "category": "payment", "data_type": "bool",
     "description": "Global payments on/off (SRS FR-83)"},
    {"key": "payment_toggle:consultation", "value": True, "category": "payment", "data_type": "bool",
     "description": "Per-module payment toggle for consultations"},
    {"key": "payment_toggle:appointment", "value": True, "category": "payment", "data_type": "bool",
     "description": "Per-module payment toggle for appointments"},
    {"key": "payment_toggle:case_service", "value": True, "category": "payment", "data_type": "bool",
     "description": "Per-module payment toggle for case services"},

    # ---------- Notifications ----------
    {"key": "notify_appointment_reminder_hours", "value": 24, "category": "notification", "data_type": "int", "description": "Hours before an appointment to send the earlier reminder. A one-hour reminder is also sent."},
    {"key": "notify_channels", "value": ["in_app", "email", "sms"], "category": "notification", "data_type": "json", "description": "Default channels for activity notifications. SMS is additionally restricted to approved templates."},

    # ---------- Appointment rules ----------
    {"key": "appointment_min_notice_hours", "value": 2, "category": "appointment", "data_type": "int", "description": "Minimum hours between booking and the appointment start time."},
    {"key": "appointment_cancel_window_hours", "value": 24, "category": "appointment", "data_type": "int", "description": "Customers and lawyers cannot cancel within this many hours of the appointment. Admins can override."},

    # ---------- Documents ----------
    {"key": "document_max_size_mb", "value": 25, "category": "document", "data_type": "int", "description": "Maximum plaintext upload size enforced by document upload services."},
    {"key": "document_allowed_types", "value": ["pdf", "docx", "jpg", "jpeg", "png"], "category": "document", "data_type": "json", "description": "Allowed document filename extensions, without dots."},

    # ---------- Tax / Currency ----------
    {"key": "currency", "value": "ETB", "category": "tax", "data_type": "string", "description": "Default ISO currency for newly created platform invoices and public configuration."},
    {"key": "vat_rate", "value": 0.15, "category": "tax", "data_type": "json", "description": "VAT rate from 0 to 1, applied to new invoices when tax is not explicitly supplied."},

    # ---------- Phase 3: Geo search ----------
    {"key": "search_default_radius_km", "value": 10, "category": "general", "data_type": "int",
     "description": "Default radius for near-me lawyer search (FR-106)"},
    {"key": "search_max_radius_km", "value": 100, "category": "general", "data_type": "int", "description": "Maximum radius accepted by near-me lawyer search."},
    {"key": "search_privacy_jitter_km", "value": 1.5, "category": "general", "data_type": "json",
     "description": "Approximate location precision before booking (NFR-16)"},

    # ---------- Phase 3: Consultation ----------
    {"key": "consultation_max_chat_messages", "value": 5000, "category": "general", "data_type": "int",
     "description": "Per-consultation message retention cap"},
    {"key": "consultation_transcript_requires_consent", "value": True, "category": "general", "data_type": "bool", "description": "Require recorded consent before transcript content can be analyzed."},
    {"key": "consultation_webrtc_token_ttl_seconds", "value": 3600, "category": "general", "data_type": "int", "description": "Reserved for the WebRTC provider token service; current voice/video token issuing is not configured."},

    # ---------- Phase 3: Lawyer profile ----------
    {"key": "lawyer_service_radius_default_km", "value": 15, "category": "general", "data_type": "int", "description": "Default service radius assigned to newly initialized lawyer profiles."},
    {"key": "lawyer_verification_required_for_search", "value": False, "category": "general", "data_type": "bool", "description": "Require verified and publicly visible profiles in near-me lawyer search."},
]


def run() -> None:
    coll = get_collection(Collections.SETTINGS)
    inserted = 0
    skipped = 0
    now = utcnow()

    for s in DEFAULT_SETTINGS:
        if coll.find_one({"key": s["key"]}):
            skipped += 1
            continue
        coll.insert_one({**s, "created_at": now, "updated_at": now})
        inserted += 1

    total = coll.count_documents({})
    print(f"✅ Settings seeded: +{inserted} new, {skipped} already existed, total {total}")


if __name__ == "__main__":
    MongoDB.init(uri=os.getenv("MONGO_URI"), db_name=os.getenv("MONGO_DB_NAME", "catchy_finote_hig"))
    run()
