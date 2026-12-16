from core.database import get_collection
from core.collections import Collections
from models.base import utcnow, new_object_id
from bson import ObjectId

def templates_col():
    return get_collection(Collections.NOTIFICATION_TEMPLATES)

def find_template(*, code: str, channel: str, language: str) -> dict | None:
    tpl = templates_col().find_one({"code": code, "channel": channel, "language": language, "is_active": True})
    if not tpl:
        tpl = templates_col().find_one({"code": code, "channel": channel, "language": "en", "is_active": True})
    return tpl

def list_templates(search: str = None, channel: str = None):
    q = {}
    if channel: q["channel"] = channel
    if search:
        q["$or"] = [
            {"code": {"$regex": search, "$options": "i"}},
            {"subject": {"$regex": search, "$options": "i"}},
        ]
    return list(templates_col().find(q).sort([("code", 1), ("channel", 1)]))

def upsert_template(data: dict, actor_id: str) -> dict:
    data.pop("_id", None)
    data["updated_at"] = utcnow()
    data["updated_by"] = ObjectId(str(actor_id))
    
    templates_col().update_one(
        {"code": data["code"], "channel": data["channel"], "language": data["language"]},
        {
            "$set": data,
            "$setOnInsert": {"_id": new_object_id(), "created_at": utcnow()}
        },
        upsert=True
    )
    return templates_col().find_one({"code": data["code"], "channel": data["channel"], "language": data["language"]})

def delete_template(template_id: str) -> bool:
    res = templates_col().delete_one({"_id": ObjectId(str(template_id))})
    return res.deleted_count > 0

def create_default_templates():
    """Seeds the DB with professional omnichannel templates (EN & AM)."""
    templates = [
        # ═══════════════════════════════════════════════════════════════
        # APPOINTMENTS
        # ═══════════════════════════════════════════════════════════════
        {"code": "activity.appointment.booked", "channel": "in_app", "language": "en",
         "subject": "Appointment Booked", "body": "Your appointment with {lawyer_name} on {date} at {time} is confirmed."},
        {"code": "activity.appointment.booked", "channel": "in_app", "language": "am",
         "subject": "ቀጠሮ ተረጋግጧል", "body": "ከ{lawyer_name} ጋር በ{date} በ{time} የተያዘው ቀጠሮ ተረጋግጧል።"},
        {"code": "activity.appointment.booked", "channel": "email", "language": "en",
         "subject": "Appointment Confirmed — {date} {time}", "body": "Hello,\n\nYour appointment with {lawyer_name} is confirmed."},
        {"code": "activity.appointment.booked", "channel": "telegram", "language": "en",
         "subject": "📅 *Appointment Confirmed*",
         "body": "Your appointment has been successfully scheduled.\n\n*Professional:* {lawyer_name}\n*Date:* {date}\n*Time:* {time}\n\nPlease ensure you are available on time. You can join the session from your dashboard."},
        {"code": "activity.appointment.booked", "channel": "telegram", "language": "am",
         "subject": "📅 *ቀጠሮ ተረጋግጧል*",
         "body": "ቀጠሮዎ በተሳካ ሁኔታ ተይዟል።\n\n*ባለሙያ፡* {lawyer_name}\n*ቀን፡* {date}\n*ሰዓት፡* {time}\n\nእባክዎ በሰዓቱ መገኘትዎን ያረጋግጡ።"},

        {"code": "activity.appointment.rescheduled", "channel": "in_app", "language": "en",
         "subject": "Appointment Rescheduled", "body": "Your appointment with {lawyer_name} was rescheduled to {date} at {time}."},
        {"code": "activity.appointment.rescheduled", "channel": "telegram", "language": "en",
         "subject": "🔄 *Appointment Rescheduled*",
         "body": "Your appointment has been moved.\n\n*New Date:* {date}\n*New Time:* {time}\n\nLog in to view details."},
        {"code": "activity.appointment.rescheduled", "channel": "telegram", "language": "am",
         "subject": "🔄 *ቀጠሮ ተቀይሯል*",
         "body": "ቀጠሮዎ ተቀይሯል።\n\n*አዲስ ቀን፡* {date}\n*አዲስ ሰዓት፡* {time}\n\nዝርዝሩን ለማየት ይግቡ።"},

        {"code": "activity.appointment.cancelled", "channel": "in_app", "language": "en",
         "subject": "Appointment Cancelled", "body": "Appointment with {lawyer_name} on {date} was cancelled."},
        {"code": "activity.appointment.cancelled", "channel": "telegram", "language": "en",
         "subject": "❌ *Appointment Cancelled*",
         "body": "Your appointment has been cancelled.\n\n*Reason:* {reason}\n\nLog in to reschedule."},
        {"code": "activity.appointment.cancelled", "channel": "telegram", "language": "am",
         "subject": "❌ *ቀጠሮ ተሰርዟል*",
         "body": "ቀጠሮዎ ተሰርዟል።\n\n*ምክንያት፡* {reason}\n\nእንደገና ለመያዝ ይግቡ።"},

        {"code": "activity.appointment.accepted", "channel": "in_app", "language": "en",
         "subject": "Appointment Accepted", "body": "Your appointment request has been accepted."},
        {"code": "activity.appointment.accepted", "channel": "telegram", "language": "en",
         "subject": "✅ *Appointment Accepted*",
         "body": "The lawyer has accepted your appointment request.\n\nLog in to view details."},

        {"code": "activity.appointment.completed", "channel": "in_app", "language": "en",
         "subject": "Appointment Completed", "body": "Your appointment is complete. Please rate your experience."},
        {"code": "activity.appointment.completed", "channel": "telegram", "language": "en",
         "subject": "🎉 *Appointment Completed*",
         "body": "Your appointment has been completed.\n\nPlease take a moment to rate your experience on the platform."},

        {"code": "activity.appointment.no_show", "channel": "in_app", "language": "en",
         "subject": "Missed Appointment", "body": "You missed your scheduled appointment."},
        {"code": "activity.appointment.no_show", "channel": "telegram", "language": "en",
         "subject": "⚠️ *Missed Appointment*",
         "body": "You did not attend the scheduled appointment.\n\nPlease contact the lawyer to reschedule."},

        # ═══════════════════════════════════════════════════════════════
        # CASES
        # ═══════════════════════════════════════════════════════════════
        {"code": "activity.case_created", "channel": "in_app", "language": "en",
         "subject": "New Case Created", "body": "{actor_name} created a new case: {entity_name}."},
        {"code": "activity.case_created", "channel": "in_app", "language": "am",
         "subject": "አዲስ ጉዳይ ተፈጥሯል", "body": "{actor_name} አዲስ ጉዳይ ፈጥሯል፡ {entity_name}።"},
        {"code": "activity.case_created", "channel": "email", "language": "en",
         "subject": "Action Required: Case {entity_name}", "body": "Hello,\n\n{actor_name} has created a case ({entity_name}).\n\nLog in to review."},
        {"code": "activity.case_created", "channel": "email", "language": "am",
         "subject": "እርምጃ ያስፈልጋል፡ ጉዳይ {entity_name}", "body": "ሰላም፣\n\n{actor_name} ጉዳይ ({entity_name}) ፈጥረዋል።\n\nለመመልከት ይግቡ።"},
        {"code": "activity.case_created", "channel": "telegram", "language": "en",
         "subject": "📁 *New Case Created*", "body": "Hello,\n\n*{actor_name}* has created a new case.\n\n*Case Name:* {entity_name}\n\nLog in to review the details."},
        {"code": "activity.case_created", "channel": "telegram", "language": "am",
         "subject": "📁 *አዲስ ጉዳይ ተፈጥሯል*", "body": "ሰላም፣\n\n*{actor_name}* አዲስ ጉዳይ ፈጥረዋል።\n\n*የጉዳዩ ስም:* {entity_name}\n\nዝርዝሩን ለመመልከት ይግቡ።"},

        {"code": "activity.case_status_changed", "channel": "in_app", "language": "en",
         "subject": "Case Status Updated", "body": "Case {case_number} status changed to {status} by {actor_name}."},
        {"code": "activity.case_status_changed", "channel": "in_app", "language": "am",
         "subject": "የጉዳይ ሁኔታ ተሻሽሏል", "body": "ጉዳይ {case_number} ሁኔታ ወደ {status} ተቀይሯል።"},
        {"code": "activity.case_status_changed", "channel": "email", "language": "en",
         "subject": "Case {case_number} — Status: {status}", "body": "Hello,\n\nThe status of your case {case_number} has been updated to: {status}.\n\nUpdated by: {actor_name}"},
        {"code": "activity.case_status_changed", "channel": "telegram", "language": "en",
         "subject": "🔄 *Case Status Update*", "body": "*Case:* {case_number}\n*Status:* {status}\n*By:* {actor_name}"},
        {"code": "activity.case_status_changed", "channel": "telegram", "language": "am",
         "subject": "🔄 *የጉዳይ ሁኔታ ተሻሽሏል*", "body": "በጉዳይዎ (*{case_number}*) ላይ ማሻሻያ ተደርጓል፡\n\n*አዲሱ ሁኔታ:* {status}\n*ያሻሻለው፡* {actor_name}"},

        {"code": "activity.case_updated", "channel": "in_app", "language": "en",
         "subject": "Case Updated", "body": "Details for case {case_number} were updated."},
        {"code": "activity.case_updated", "channel": "telegram", "language": "en",
         "subject": "📝 *Case Updated*", "body": "*Case:* {entity_name} ({case_number})\n\nNew details have been added to your case."},
        {"code": "activity.case_updated", "channel": "telegram", "language": "am",
         "subject": "📝 *ጉዳይ ተሻሽሏል*", "body": "*ጉዳይ፡* {entity_name} ({case_number})\n\nበጉዳይዎ ላይ አዲስ ዝርዝር መረጃ ተጨምሯል።"},

        {"code": "activity.case_note_added", "channel": "in_app", "language": "en",
         "subject": "New Note Added", "body": "A new note was added to case {case_number}."},
        {"code": "activity.case_note_added", "channel": "in_app", "language": "am",
         "subject": "አዲስ ማስታወሻ ተጨምሯል", "body": "በጉዳይ {case_number} ላይ አዲስ ማስታወሻ ተጨምሯል።"},
        {"code": "activity.case_note_added", "channel": "telegram", "language": "en",
         "subject": "📝 *New Note Added*", "body": "A new note was added to case *{entity_name}* ({case_number})."},
        {"code": "activity.case_note_added", "channel": "telegram", "language": "am",
         "subject": "📝 *አዲስ ማስታወሻ ተጨምሯል*", "body": "በጉዳዩ *{entity_name}* ({case_number}) ላይ አዲስ ማስታወሻ ተጨምሯል።"},
        {"code": "activity.consultation.requested", "channel": "in_app", "language": "en",
         "subject": "Consultation Requested", "body": "A consultation with {lawyer_name} has been requested."},
        {"code": "activity.consultation.requested", "channel": "in_app", "language": "am",
         "subject": "ቀጠሮ ተረገዱት", "body": "{lawyer_name} ዎች ተረገዱት።"},
    ]
    
    for t in templates:
        templates_col().update_one(
            {"code": t["code"], "channel": t["channel"], "language": t["language"]},
            {"$set": {**t, "is_active": True, "updated_at": utcnow()}},
            upsert=True
        )