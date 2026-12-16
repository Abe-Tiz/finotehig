"""
Seed notification templates — ALL System Templates.
"""

import os
from dotenv import load_dotenv
from core.collections import Collections
from core.database import MongoDB, get_collection
from models.base import new_object_id, utcnow

load_dotenv()

TEMPLATES: list[dict] = [
    # ═══════════════════════════════════════════════════════════════
    # AUTH & USER
    # ═══════════════════════════════════════════════════════════════
    {
        "code": "auth.welcome", "channel": "email", "language": "en",
        "subject": "Welcome to Catchy Finote-hig",
        "body": "Hello {full_name}, welcome to Catchy Finote-hig. Your account is ready.",
        "variables": ["full_name"],
    },
    {
        "code": "auth.password_reset", "channel": "email", "language": "en",
        "subject": "Password reset request",
        "body": "Use this token to reset your password: {token}. Expires in 30 minutes.",
        "variables": ["token"],
    },
    {
        "code": "auth.password_reset", "channel": "email", "language": "am",
        "subject": "የይለፍ ቃል ማስተካከያ",
        "body": "ይለፍ ቃልዎን ለማስተካከል ይህን ቶክን ይጠቀሙ: {token}። በ30 ደቂቃ ያበቃል።",
        "variables": ["token"],
    },
    {
        "code": "activity.user_registered", "channel": "in_app", "language": "en",
        "subject": "New User: {actor_name}",
        "body": "A new {user_type} has registered on the platform.\n\nName: {actor_name}\nEmail: {email}\nPhone: {phone}",
        "variables": ["actor_name", "user_type", "email", "phone"],
    },
    {
        "code": "activity.user_registered", "channel": "email", "language": "en",
        "subject": "New Registration: {actor_name}",
        "body": "A new {user_type} has registered on the platform.\n\nName: {actor_name}\nEmail: {email}\nPhone: {phone}",
        "variables": ["actor_name", "user_type", "email", "phone"],
    },
    {
        "code": "activity.user_registered", "channel": "telegram", "language": "en",
        "subject": None, "body": "🔔 New {user_type} registered: {actor_name}\nEmail: {email}\nPhone: {phone}",
        "variables": ["actor_name", "user_type", "email", "phone"],
    },

    # ═══════════════════════════════════════════════════════════════
    # CASES
    # ═══════════════════════════════════════════════════════════════
    {
        "code": "activity.case_created", "channel": "in_app", "language": "en",
        "subject": "New Case Created", "body": "{actor_name} created a new case: {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.case_created", "channel": "in_app", "language": "am",
        "subject": "አዲስ ጉዳይ ተፈጥሯል", "body": "{actor_name} አዲስ ጉዳይ ፈጥሯል፡ {entity_name}።",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.case_created", "channel": "email", "language": "en",
        "subject": "Action Required: Case {entity_name}", "body": "Hello,\n\n{actor_name} has created a case ({entity_name}).",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.case_created", "channel": "telegram", "language": "en",
        "subject": "📁 *New Case Created*", "body": "*{actor_name}* has created a new case.\n\n*Case Name:* {entity_name}",
        "variables": ["actor_name", "entity_name"],
    },

    {
        "code": "activity.case_status_changed", "channel": "in_app", "language": "en",
        "subject": "Case Status Updated", "body": "Case {case_number} status changed to {status} by {actor_name}.",
        "variables": ["case_number", "status", "actor_name"],
    },
    {
        "code": "activity.case_status_changed", "channel": "in_app", "language": "am",
        "subject": "የጉዳይ ሁኔታ ተሻሽሏል", "body": "ጉዳይ {case_number} ሁኔታ ወደ {status} ተቀይሯል።",
        "variables": ["case_number", "status", "actor_name"],
    },
    {
        "code": "activity.case_status_changed", "channel": "email", "language": "en",
        "subject": "Case {case_number} — Status: {status}", "body": "The status of your case {case_number} has been updated to: {status}.",
        "variables": ["case_number", "status", "actor_name"],
    },
    {
        "code": "activity.case_status_changed", "channel": "telegram", "language": "en",
        "subject": "🔄 *Case Status Update*", "body": "*Case:* {case_number}\n*Status:* {status}",
        "variables": ["case_number", "status", "actor_name"],
    },

    {
        "code": "activity.case_updated", "channel": "in_app", "language": "en",
        "subject": "Case Updated", "body": "Details for case {case_number} were updated.",
        "variables": ["case_number", "entity_name"],
    },
    {
        "code": "activity.case_updated", "channel": "email", "language": "en",
        "subject": "Case Updated", "body": "Details for case {case_number} were updated.",
        "variables": ["case_number", "entity_name"],
    },
    {
        "code": "activity.case_updated", "channel": "telegram", "language": "en",
        "subject": "📝 *Case Updated*", "body": "*Case:* {entity_name} ({case_number})",
        "variables": ["case_number", "entity_name"],
    },

    {
        "code": "activity.case_note_added", "channel": "in_app", "language": "en",
        "subject": "New Note Added", "body": "A new note was added to case {case_number}.",
        "variables": ["case_number", "entity_name"],
    },
    {
        "code": "activity.case_note_added", "channel": "email", "language": "en",
        "subject": "New Note Added", "body": "A new note was added to case {case_number}.",
        "variables": ["case_number", "entity_name"],
    },
    {
        "code": "activity.case_note_added", "channel": "telegram", "language": "en",
        "subject": "📝 *New Note Added*", "body": "A new note was added to case *{entity_name}* ({case_number}).",
        "variables": ["case_number", "entity_name"],
    },

    # ═══════════════════════════════════════════════════════════════
    # APPOINTMENTS
    # ═══════════════════════════════════════════════════════════════
    {
        "code": "activity.appointment.booked", "channel": "in_app", "language": "en",
        "subject": "Appointment Booked", "body": "Your appointment with {lawyer_name} on {date} at {time} is confirmed.",
        "variables": ["lawyer_name", "date", "time"],
    },
    {
        "code": "activity.appointment.booked", "channel": "in_app", "language": "am",
        "subject": "ቀጠሮ ተረጋግጧል", "body": "ከ{lawyer_name} ጋር በ{date} በ{time} የተያዘው ቀጠሮ ተረጋግጧል።",
        "variables": ["lawyer_name", "date", "time"],
    },
    {
        "code": "activity.appointment.booked", "channel": "email", "language": "en",
        "subject": "Appointment Confirmed — {date} {time}", "body": "Hello,\n\nYour appointment with {lawyer_name} is confirmed.",
        "variables": ["lawyer_name", "date", "time"],
    },
    {
        "code": "activity.appointment.booked", "channel": "telegram", "language": "en",
        "subject": "📅 *Appointment Confirmed*", "body": "Your appointment has been successfully scheduled.\n\n*Professional:* {lawyer_name}\n*Date:* {date}\n*Time:* {time}",
        "variables": ["lawyer_name", "date", "time"],
    },

    {
        "code": "activity.appointment.rescheduled", "channel": "in_app", "language": "en",
        "subject": "Appointment Rescheduled", "body": "Your appointment with {lawyer_name} was rescheduled to {date} at {time}.",
        "variables": ["lawyer_name", "date", "time"],
    },
    {
        "code": "activity.appointment.rescheduled", "channel": "email", "language": "en",
        "subject": "Appointment Rescheduled", "body": "Your appointment with {lawyer_name} was rescheduled to {date} at {time}.",
        "variables": ["lawyer_name", "date", "time"],
    },
    {
        "code": "activity.appointment.rescheduled", "channel": "telegram", "language": "en",
        "subject": "🔄 *Appointment Rescheduled*", "body": "Your appointment has been moved.\n\n*New Date:* {date}\n*New Time:* {time}",
        "variables": ["date", "time"],
    },

    {
        "code": "activity.appointment.cancelled", "channel": "in_app", "language": "en",
        "subject": "Appointment Cancelled", "body": "Appointment with {lawyer_name} on {date} was cancelled. Reason: {reason}",
        "variables": ["lawyer_name", "date", "reason"],
    },
    {
        "code": "activity.appointment.cancelled", "channel": "email", "language": "en",
        "subject": "Appointment Cancelled", "body": "Appointment with {lawyer_name} on {date} was cancelled. Reason: {reason}",
        "variables": ["lawyer_name", "date", "reason"],
    },
    {
        "code": "activity.appointment.cancelled", "channel": "telegram", "language": "en",
        "subject": "❌ *Appointment Cancelled*", "body": "Your appointment has been cancelled.\n\n*Reason:* {reason}",
        "variables": ["reason"],
    },

    {
        "code": "activity.appointment.accepted", "channel": "in_app", "language": "en",
        "subject": "Appointment Accepted", "body": "Your appointment request has been accepted.",
        "variables": [],
    },
    {
        "code": "activity.appointment.accepted", "channel": "email", "language": "en",
        "subject": "Appointment Accepted", "body": "Your appointment request has been accepted.",
        "variables": [],
    },
    {
        "code": "activity.appointment.accepted", "channel": "telegram", "language": "en",
        "subject": "✅ *Appointment Accepted*", "body": "The lawyer has accepted your appointment request.",
        "variables": [],
    },

    {
        "code": "activity.appointment.completed", "channel": "in_app", "language": "en",
        "subject": "Appointment Completed", "body": "Your appointment is complete. Please rate your experience.",
        "variables": [],
    },
    {
        "code": "activity.appointment.completed", "channel": "email", "language": "en",
        "subject": "Appointment Completed", "body": "Your appointment is complete. Please rate your experience.",
        "variables": [],
    },
    {
        "code": "activity.appointment.completed", "channel": "telegram", "language": "en",
        "subject": "🎉 *Appointment Completed*", "body": "Your appointment has been completed.",
        "variables": [],
    },

    {
        "code": "activity.appointment.no_show", "channel": "in_app", "language": "en",
        "subject": "Missed Appointment", "body": "You missed your scheduled appointment.",
        "variables": [],
    },
    {
        "code": "activity.appointment.no_show", "channel": "email", "language": "en",
        "subject": "Missed Appointment", "body": "You missed your scheduled appointment.",
        "variables": [],
    },
    {
        "code": "activity.appointment.no_show", "channel": "telegram", "language": "en",
        "subject": "⚠️ *Missed Appointment*", "body": "You did not attend the scheduled appointment.",
        "variables": [],
    },

    {
        "code": "activity.appointment.extension_requested", "channel": "in_app", "language": "en",
        "subject": "Time Change Requested", "body": "A request to change the time for appointment {appointment_number} has been submitted.",
        "variables": ["appointment_number", "reason"],
    },
    {
        "code": "activity.appointment.extension_requested", "channel": "email", "language": "en",
        "subject": "Time Change Requested", "body": "A request to change the time for appointment {appointment_number} has been submitted.",
        "variables": ["appointment_number", "reason"],
    },
    {
        "code": "activity.appointment.extension_requested", "channel": "telegram", "language": "en",
        "subject": "⏰ *Time Change Requested*", "body": "Time change requested for appointment {appointment_number}. Reason: {reason}",
        "variables": ["appointment_number", "reason"],
    },

    {
        "code": "activity.appointment.extension_responded", "channel": "in_app", "language": "en",
        "subject": "Time Change Responded", "body": "The time change request for appointment {appointment_number} was {status}.",
        "variables": ["appointment_number", "status"],
    },
    {
        "code": "activity.appointment.extension_responded", "channel": "email", "language": "en",
        "subject": "Time Change Responded", "body": "The time change request for appointment {appointment_number} was {status}.",
        "variables": ["appointment_number", "status"],
    },
    {
        "code": "activity.appointment.extension_responded", "channel": "telegram", "language": "en",
        "subject": "🔄 *Time Change Responded*", "body": "Time change request for appointment {appointment_number} was {status}.",
        "variables": ["appointment_number", "status"],
    },

    # ═══════════════════════════════════════════════════════════════
    # CONSULTATIONS
    # ═══════════════════════════════════════════════════════════════
    {
        "code": "activity.consultation.requested", "channel": "in_app", "language": "en",
        "subject": "New Consultation Request", "body": "{actor_name} has requested a new consultation regarding {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.consultation.requested", "channel": "email", "language": "en",
        "subject": "New Consultation Request", "body": "{actor_name} has requested a new consultation regarding {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.consultation.requested", "channel": "telegram", "language": "en",
        "subject": "💬 *New Consultation Request*", "body": "New consultation requested by {actor_name} regarding {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },

    {
        "code": "activity.consultation.accepted", "channel": "in_app", "language": "en",
        "subject": "Consultation Accepted", "body": "Your consultation for {entity_name} has been accepted.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.consultation.accepted", "channel": "email", "language": "en",
        "subject": "Consultation Accepted", "body": "Your consultation for {entity_name} has been accepted.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.consultation.accepted", "channel": "telegram", "language": "en",
        "subject": "✅ *Consultation Accepted*", "body": "Your consultation for {entity_name} has been accepted.",
        "variables": ["entity_name"],
    },

    {
        "code": "activity.consultation.declined", "channel": "in_app", "language": "en",
        "subject": "Consultation Declined", "body": "Your consultation for {entity_name} was declined. Reason: {reason}",
        "variables": ["entity_name", "reason"],
    },
    {
        "code": "activity.consultation.declined", "channel": "email", "language": "en",
        "subject": "Consultation Declined", "body": "Your consultation for {entity_name} was declined. Reason: {reason}",
        "variables": ["entity_name", "reason"],
    },
    {
        "code": "activity.consultation.declined", "channel": "telegram", "language": "en",
        "subject": "❌ *Consultation Declined*", "body": "Your consultation for {entity_name} was declined. Reason: {reason}",
        "variables": ["entity_name", "reason"],
    },

    {
        "code": "activity.consultation.completed", "channel": "in_app", "language": "en",
        "subject": "Consultation Completed", "body": "Your consultation for {entity_name} has been completed.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.consultation.completed", "channel": "email", "language": "en",
        "subject": "Consultation Completed", "body": "Your consultation for {entity_name} has been completed.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.consultation.completed", "channel": "telegram", "language": "en",
        "subject": "🏁 *Consultation Completed*", "body": "Your consultation for {entity_name} has been completed.",
        "variables": ["entity_name"],
    },

    {
        "code": "activity.consultation.cancelled", "channel": "in_app", "language": "en",
        "subject": "Consultation Cancelled", "body": "Your consultation for {entity_name} was cancelled.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.consultation.cancelled", "channel": "email", "language": "en",
        "subject": "Consultation Cancelled", "body": "Your consultation for {entity_name} was cancelled.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.consultation.cancelled", "channel": "telegram", "language": "en",
        "subject": "❌ *Consultation Cancelled*", "body": "Your consultation for {entity_name} was cancelled.",
        "variables": ["entity_name"],
    },

    # ═══════════════════════════════════════════════════════════════
    # SERVICE OFFERINGS (✅ ADDED MISSING TEMPLATES)
    # ═══════════════════════════════════════════════════════════════
    {
        "code": "activity.service.requested", "channel": "in_app", "language": "en",
        "subject": "New Service Request", "body": "{actor_name} has requested: {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.service.requested", "channel": "email", "language": "en",
        "subject": "New Service Request: {entity_name}", "body": "{actor_name} has requested: {entity_name}.\n\nPlease log in to review the details.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.service.requested", "channel": "telegram", "language": "en",
        "subject": None, "body": "🛎️ New service request from {actor_name} for: {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    
    {
        "code": "activity.service.accepted", "channel": "in_app", "language": "en",
        "subject": "Service Request Accepted", "body": "Your request for {entity_name} was accepted.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.service.accepted", "channel": "email", "language": "en",
        "subject": "Service Request Accepted", "body": "Your request for {entity_name} was accepted.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.service.accepted", "channel": "telegram", "language": "en",
        "subject": None, "body": "✅ Your request for {entity_name} was accepted.",
        "variables": ["entity_name"],
    },

    {
        "code": "activity.service.delivered", "channel": "in_app", "language": "en",
        "subject": "Service Delivered", "body": "{entity_name} has been delivered. Please confirm.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.service.delivered", "channel": "email", "language": "en",
        "subject": "Service Delivered", "body": "{entity_name} has been delivered. Please confirm.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.service.delivered", "channel": "telegram", "language": "en",
        "subject": None, "body": "📦 {entity_name} has been delivered. Please confirm.",
        "variables": ["entity_name"],
    },

    {
        "code": "activity.service.cancelled", "channel": "in_app", "language": "en",
        "subject": "Service Request Cancelled", "body": "The service request for {entity_name} was cancelled. Reason: {reason}",
        "variables": ["entity_name", "reason"],
    },
    {
        "code": "activity.service.cancelled", "channel": "email", "language": "en",
        "subject": "Service Request Cancelled", "body": "The service request for {entity_name} was cancelled. Reason: {reason}",
        "variables": ["entity_name", "reason"],
    },
    {
        "code": "activity.service.cancelled", "channel": "telegram", "language": "en",
        "subject": None, "body": "❌ The service request for {entity_name} was cancelled. Reason: {reason}",
        "variables": ["entity_name", "reason"],
    },

    # ═══════════════════════════════════════════════════════════════
    # PAYMENTS & FINANCE
    # ═══════════════════════════════════════════════════════════════
    {
        "code": "invoice.created", "channel": "in_app", "language": "en",
        "subject": "New invoice", "body": "Invoice {invoice_number} for {amount} has been issued.",
        "variables": ["invoice_number", "amount"],
    },
    {
        "code": "invoice.created", "channel": "email", "language": "en",
        "subject": "Invoice {invoice_number}", "body": "A new invoice has been issued:\n  • Invoice #: {invoice_number}\n  • Amount: {amount}",
        "variables": ["invoice_number", "amount"],
    },
    {
        "code": "payment.success", "channel": "in_app", "language": "en",
        "subject": "Payment received", "body": "Payment {payment_reference} of {amount} succeeded.",
        "variables": ["payment_reference", "amount"],
    },
    {
        "code": "payment.success", "channel": "email", "language": "en",
        "subject": "Payment confirmation", "body": "We received your payment.\nReference: {payment_reference}",
        "variables": ["payment_reference", "amount"],
    },
    {
        "code": "payment.failed", "channel": "in_app", "language": "en",
        "subject": "Payment failed", "body": "Payment {payment_reference} failed. Reason: {reason}",
        "variables": ["payment_reference", "reason"],
    },
    {
        "code": "wallet.credited", "channel": "in_app", "language": "en",
        "subject": "Wallet credited", "body": "You earned {amount_minor} minor units.",
        "variables": ["amount_minor", "balance_minor"],
    },
    {
        "code": "wallet.debited", "channel": "in_app", "language": "en",
        "subject": "Wallet debited", "body": "Wallet debited by {amount_minor} minor units.",
        "variables": ["amount_minor", "balance_minor"],
    },
    {
        "code": "withdrawal.requested", "channel": "in_app", "language": "en",
        "subject": "Withdrawal requested", "body": "Your withdrawal of {amount_minor} is pending review.",
        "variables": ["amount_minor"],
    },
    {
        "code": "withdrawal.approved", "channel": "in_app", "language": "en",
        "subject": "Withdrawal approved", "body": "Your withdrawal of {amount_minor} was approved.",
        "variables": ["amount_minor"],
    },
    {
        "code": "withdrawal.rejected", "channel": "in_app", "language": "en",
        "subject": "Withdrawal rejected", "body": "Your withdrawal was rejected. Reason: {reason}",
        "variables": ["reason"],
    },
    {
        "code": "refund.requested", "channel": "in_app", "language": "en",
        "subject": "Refund requested", "body": "Refund of {amount_minor} pending review.",
        "variables": ["amount_minor"],
    },
    {
        "code": "refund.approved", "channel": "in_app", "language": "en",
        "subject": "Refund approved", "body": "Refund of {amount_minor} processed. Credited to your wallet.",
        "variables": ["amount_minor"],
    },

    # ═══════════════════════════════════════════════════════════════
    # LOYALTY, RATINGS, EVENTS, COURSES
    # ═══════════════════════════════════════════════════════════════
    {
        "code": "loyalty.earned", "channel": "in_app", "language": "en",
        "subject": "Loyalty points earned", "body": "You earned {points} loyalty points. Balance: {balance}.",
        "variables": ["points", "balance"],
    },
    {
        "code": "loyalty.tier_upgraded", "channel": "in_app", "language": "en",
        "subject": "Loyalty tier upgraded", "body": "Congratulations! You're now {tier}.",
        "variables": ["tier"],
    },
    {
        "code": "rating.received", "channel": "in_app", "language": "en",
        "subject": "New rating received", "body": "You received a {score}-star rating.",
        "variables": ["score"],
    },
    {
        "code": "event.registered", "channel": "in_app", "language": "en",
        "subject": "Event registration confirmed", "body": "You're registered for {event_title} on {start_at}.",
        "variables": ["event_title", "start_at"],
    },
    {
        "code": "course.enrolled", "channel": "in_app", "language": "en",
        "subject": "Course enrollment confirmed", "body": "You've enrolled in {course_title}.",
        "variables": ["course_title"],
    },
    {
        "code": "course.completed", "channel": "in_app", "language": "en",
        "subject": "Course completed", "body": "Congratulations! You completed {course_title}.",
        "variables": ["course_title"],
    },

    # ═══════════════════════════════════════════════════════════════
    # KYC & CREDENTIALS
    # ═══════════════════════════════════════════════════════════════
    {
        "code": "activity.kyc_submitted", "channel": "in_app", "language": "en",
        "subject": "New KYC Submission", "body": "{actor_name} has submitted KYC documents for review.",
        "variables": ["actor_name"],
    },
    {
        "code": "activity.kyc_submitted", "channel": "email", "language": "en",
        "subject": "New KYC Submission", "body": "{actor_name} has submitted KYC documents for review.",
        "variables": ["actor_name"],
    },
    {
        "code": "activity.kyc_submitted", "channel": "telegram", "language": "en",
        "subject": None, "body": "🪪 {actor_name} has submitted KYC documents for review.",
        "variables": ["actor_name"],
    },
    {
        "code": "activity.kyc_approved", "channel": "in_app", "language": "en",
        "subject": "KYC Approved", "body": "Your KYC has been approved by the administration.",
        "variables": [],
    },
    {
        "code": "activity.kyc_approved", "channel": "email", "language": "en",
        "subject": "KYC Approved", "body": "Your KYC has been approved by the administration.",
        "variables": [],
    },
    {
        "code": "activity.kyc_approved", "channel": "telegram", "language": "en",
        "subject": None, "body": "✅ Your KYC has been approved!",
        "variables": [],
    },
    {
        "code": "activity.kyc_rejected", "channel": "in_app", "language": "en",
        "subject": "KYC Rejected", "body": "Your KYC submission was rejected. Reason: {reason}",
        "variables": ["reason"],
    },
    {
        "code": "activity.kyc_rejected", "channel": "email", "language": "en",
        "subject": "KYC Rejected", "body": "Your KYC submission was rejected. Reason: {reason}",
        "variables": ["reason"],
    },
    {
        "code": "activity.kyc_rejected", "channel": "telegram", "language": "en",
        "subject": None, "body": "❌ Your KYC submission was rejected. Reason: {reason}",
        "variables": ["reason"],
    },
    {
        "code": "activity.credential_submitted", "channel": "in_app", "language": "en",
        "subject": "New Credential Uploaded", "body": "{actor_name} uploaded a new credential: {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.credential_submitted", "channel": "email", "language": "en",
        "subject": "New Credential Uploaded", "body": "{actor_name} uploaded a new credential: {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.credential_submitted", "channel": "telegram", "language": "en",
        "subject": None, "body": "📜 {actor_name} uploaded a new credential: {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.credential_approved", "channel": "in_app", "language": "en",
        "subject": "Credential Verified", "body": "Your credential '{entity_name}' has been verified.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.credential_approved", "channel": "email", "language": "en",
        "subject": "Credential Verified", "body": "Your credential '{entity_name}' has been verified.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.credential_approved", "channel": "telegram", "language": "en",
        "subject": None, "body": "✅ Your credential '{entity_name}' has been verified.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.credential_rejected", "channel": "in_app", "language": "en",
        "subject": "Credential Rejected", "body": "Your credential '{entity_name}' was rejected. Reason: {reason}",
        "variables": ["entity_name", "reason"],
    },
    {
        "code": "activity.credential_rejected", "channel": "email", "language": "en",
        "subject": "Credential Rejected", "body": "Your credential '{entity_name}' was rejected. Reason: {reason}",
        "variables": ["entity_name", "reason"],
    },
    {
        "code": "activity.credential_rejected", "channel": "telegram", "language": "en",
        "subject": None, "body": "❌ Your credential '{entity_name}' was rejected. Reason: {reason}",
        "variables": ["entity_name", "reason"],
    },


        # ═══════════════════════════════════════════════════════════════
    # SMS TEMPLATES
    # ═══════════════════════════════════════════════════════════════
    {
        "code": "auth.welcome", "channel": "sms", "language": "en",
        "subject": None, "body": "Welcome to Catchy Finote-hig, {full_name}! Your account is ready.",
        "variables": ["full_name"],
    },
    {
        "code": "auth.password_reset", "channel": "sms", "language": "en",
        "subject": None, "body": "Your password reset token is {token}. Expires in 30 mins.",
        "variables": ["token"],
    },
    {
        "code": "activity.user_registered", "channel": "sms", "language": "en",
        "subject": None, "body": "New {user_type} registered: {actor_name}.",
        "variables": ["actor_name", "user_type"],
    },
    {
        "code": "activity.case_created", "channel": "sms", "language": "en",
        "subject": None, "body": "{actor_name} created a new case: {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.case_status_changed", "channel": "sms", "language": "en",
        "subject": None, "body": "Case {case_number} status changed to {status}.",
        "variables": ["case_number", "status"],
    },
    {
        "code": "activity.case_updated", "channel": "sms", "language": "en",
        "subject": None, "body": "Details for case {case_number} updated.",
        "variables": ["case_number"],
    },
    {
        "code": "activity.case_note_added", "channel": "sms", "language": "en",
        "subject": None, "body": "A new note was added to case {case_number}.",
        "variables": ["case_number"],
    },
    {
        "code": "activity.appointment.booked", "channel": "sms", "language": "en",
        "subject": None, "body": "Appointment with {lawyer_name} confirmed for {date} at {time}.",
        "variables": ["lawyer_name", "date", "time"],
    },
    {
        "code": "activity.appointment.rescheduled", "channel": "sms", "language": "en",
        "subject": None, "body": "Appointment rescheduled to {date} at {time}.",
        "variables": ["date", "time"],
    },
    {
        "code": "activity.appointment.cancelled", "channel": "sms", "language": "en",
        "subject": None, "body": "Appointment cancelled. Reason: {reason}.",
        "variables": ["reason"],
    },
    {
        "code": "activity.appointment.accepted", "channel": "sms", "language": "en",
        "subject": None, "body": "Your appointment request has been accepted.",
        "variables": [],
    },
    {
        "code": "activity.appointment.completed", "channel": "sms", "language": "en",
        "subject": None, "body": "Your appointment is complete. Please rate your experience.",
        "variables": [],
    },
    {
        "code": "activity.appointment.no_show", "channel": "sms", "language": "en",
        "subject": None, "body": "You missed your scheduled appointment.",
        "variables": [],
    },
    {
        "code": "activity.appointment.extension_requested", "channel": "sms", "language": "en",
        "subject": None, "body": "Time change requested for appointment {appointment_number}.",
        "variables": ["appointment_number"],
    },
    {
        "code": "activity.appointment.extension_responded", "channel": "sms", "language": "en",
        "subject": None, "body": "Time change request for {appointment_number} was {status}.",
        "variables": ["appointment_number", "status"],
    },
    {
        "code": "activity.consultation.requested", "channel": "sms", "language": "en",
        "subject": None, "body": "New consultation requested by {actor_name} regarding {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.consultation.accepted", "channel": "sms", "language": "en",
        "subject": None, "body": "Consultation for {entity_name} accepted.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.consultation.declined", "channel": "sms", "language": "en",
        "subject": None, "body": "Consultation for {entity_name} declined. Reason: {reason}.",
        "variables": ["entity_name", "reason"],
    },
    {
        "code": "activity.consultation.completed", "channel": "sms", "language": "en",
        "subject": None, "body": "Consultation for {entity_name} completed.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.consultation.cancelled", "channel": "sms", "language": "en",
        "subject": None, "body": "Consultation for {entity_name} cancelled.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.service.requested", "channel": "sms", "language": "en",
        "subject": None, "body": "New service request from {actor_name} for: {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.service.accepted", "channel": "sms", "language": "en",
        "subject": None, "body": "Request for {entity_name} accepted.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.service.delivered", "channel": "sms", "language": "en",
        "subject": None, "body": "{entity_name} delivered. Please confirm.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.service.cancelled", "channel": "sms", "language": "en",
        "subject": None, "body": "Request for {entity_name} cancelled. Reason: {reason}.",
        "variables": ["entity_name", "reason"],
    },
    {
        "code": "invoice.created", "channel": "sms", "language": "en",
        "subject": None, "body": "Invoice {invoice_number} issued for {amount}.",
        "variables": ["invoice_number", "amount"],
    },
    {
        "code": "payment.success", "channel": "sms", "language": "en",
        "subject": None, "body": "Payment {payment_reference} of {amount} succeeded.",
        "variables": ["payment_reference", "amount"],
    },
    {
        "code": "payment.failed", "channel": "sms", "language": "en",
        "subject": None, "body": "Payment {payment_reference} failed. Reason: {reason}.",
        "variables": ["payment_reference", "reason"],
    },
    {
        "code": "wallet.credited", "channel": "sms", "language": "en",
        "subject": None, "body": "Wallet credited: {amount_minor} minor units.",
        "variables": ["amount_minor"],
    },
    {
        "code": "wallet.debited", "channel": "sms", "language": "en",
        "subject": None, "body": "Wallet debited: {amount_minor} minor units.",
        "variables": ["amount_minor"],
    },
    {
        "code": "withdrawal.requested", "channel": "sms", "language": "en",
        "subject": None, "body": "Withdrawal of {amount_minor} pending review.",
        "variables": ["amount_minor"],
    },
    {
        "code": "withdrawal.approved", "channel": "sms", "language": "en",
        "subject": None, "body": "Withdrawal of {amount_minor} approved.",
        "variables": ["amount_minor"],
    },
    {
        "code": "withdrawal.rejected", "channel": "sms", "language": "en",
        "subject": None, "body": "Withdrawal rejected. Reason: {reason}.",
        "variables": ["reason"],
    },
    {
        "code": "refund.requested", "channel": "sms", "language": "en",
        "subject": None, "body": "Refund of {amount_minor} pending review.",
        "variables": ["amount_minor"],
    },
    {
        "code": "refund.approved", "channel": "sms", "language": "en",
        "subject": None, "body": "Refund of {amount_minor} processed to your wallet.",
        "variables": ["amount_minor"],
    },
    {
        "code": "loyalty.earned", "channel": "sms", "language": "en",
        "subject": None, "body": "You earned {points} loyalty points. Balance: {balance}.",
        "variables": ["points", "balance"],
    },
    {
        "code": "loyalty.tier_upgraded", "channel": "sms", "language": "en",
        "subject": None, "body": "Congratulations! You're now {tier}.",
        "variables": ["tier"],
    },
    {
        "code": "rating.received", "channel": "sms", "language": "en",
        "subject": None, "body": "You received a {score}-star rating.",
        "variables": ["score"],
    },
    {
        "code": "event.registered", "channel": "sms", "language": "en",
        "subject": None, "body": "You're registered for {event_title} on {start_at}.",
        "variables": ["event_title", "start_at"],
    },
    {
        "code": "course.enrolled", "channel": "sms", "language": "en",
        "subject": None, "body": "You've enrolled in {course_title}.",
        "variables": ["course_title"],
    },
    {
        "code": "course.completed", "channel": "sms", "language": "en",
        "subject": None, "body": "Congratulations! You completed {course_title}.",
        "variables": ["course_title"],
    },
    {
        "code": "activity.kyc_submitted", "channel": "sms", "language": "en",
        "subject": None, "body": "{actor_name} submitted KYC documents for review.",
        "variables": ["actor_name"],
    },
    {
        "code": "activity.kyc_approved", "channel": "sms", "language": "en",
        "subject": None, "body": "Your KYC has been approved!",
        "variables": [],
    },
    {
        "code": "activity.kyc_rejected", "channel": "sms", "language": "en",
        "subject": None, "body": "KYC rejected. Reason: {reason}.",
        "variables": ["reason"],
    },
    {
        "code": "activity.credential_submitted", "channel": "sms", "language": "en",
        "subject": None, "body": "{actor_name} uploaded a new credential: {entity_name}.",
        "variables": ["actor_name", "entity_name"],
    },
    {
        "code": "activity.credential_approved", "channel": "sms", "language": "en",
        "subject": None, "body": "Your credential '{entity_name}' has been verified.",
        "variables": ["entity_name"],
    },
    {
        "code": "activity.credential_rejected", "channel": "sms", "language": "en",
        "subject": None, "body": "Credential '{entity_name}' rejected. Reason: {reason}.",
        "variables": ["entity_name", "reason"],
    },


    # ═══════════════════════════════════════════════════════════════
    # ACCOUNT STATUS (ACTIVATED / SUSPENDED)
    # ═══════════════════════════════════════════════════════════════
    # --- User Activated ---
    {
        "code": "activity.user_activated", "channel": "in_app", "language": "en",
        "subject": "Account Activated", "body": "Your account has been activated by an administrator. You can now log in and access the platform.",
        "variables": [],
    },
    {
        "code": "activity.user_activated", "channel": "email", "language": "en",
        "subject": "Your Catchy Finote-hig Account is Active", "body": "Hello {full_name},\n\nYour account has been successfully activated. Welcome aboard!",
        "variables": ["full_name"],
    },
    {
        "code": "activity.user_activated", "channel": "telegram", "language": "en",
        "subject": None, "body": "✅ *Account Activated*\n\nYour account has been activated. You can now use all platform features.",
        "variables": [],
    },
    {
        "code": "activity.user_activated", "channel": "sms", "language": "en",
        "subject": None, "body": "Your Catchy Finote-hig account is now active. Welcome!",
        "variables": [],
    },

    # --- User Suspended ---
    {
        "code": "activity.user_suspended", "channel": "in_app", "language": "en",
        "subject": "Account Suspended", "body": "Your account has been suspended. Reason: {reason}. Please contact support for assistance.",
        "variables": ["reason"],
    },
    {
        "code": "activity.user_suspended", "channel": "email", "language": "en",
        "subject": "Account Suspended", "body": "Hello {full_name},\n\nYour account has been suspended.\n\nReason: {reason}\n\nPlease contact support if you believe this is a mistake.",
        "variables": ["full_name", "reason"],
    },
    {
        "code": "activity.user_suspended", "channel": "telegram", "language": "en",
        "subject": None, "body": "❌ *Account Suspended*\n\nYour account has been suspended.\n*Reason:* {reason}",
        "variables": ["reason"],
    },
    {
        "code": "activity.user_suspended", "channel": "sms", "language": "en",
        "subject": None, "body": "Your account has been suspended. Reason: {reason}.",
        "variables": ["reason"],
    },


    # ═══════════════════════════════════════════════════════════════
    # EVENTS (REGISTRATION & CERTIFICATES)
    # ═══════════════════════════════════════════════════════════════
    
    # --- Organizer Notification (Someone registered for your event) ---
    {
        "code": "activity.event_registered", "channel": "in_app", "language": "en",
        "subject": "New Event Registration", 
        "body": "{actor_name} has registered for your event: {event_title}.",
        "variables": ["actor_name", "event_title"],
    },
    {
        "code": "activity.event_registered", "channel": "email", "language": "en",
        "subject": "New Registration: {event_title}", 
        "body": "Hello,\n\n{actor_name} has successfully registered for your event: {event_title}.\n\nLog in to your dashboard to manage attendees.",
        "variables": ["actor_name", "event_title"],
    },
    {
        "code": "activity.event_registered", "channel": "telegram", "language": "en",
        "subject": None, 
        "body": "👤 *New Registration*\n\n{actor_name} registered for *{event_title}*.",
        "variables": ["actor_name", "event_title"],
    },

    # --- Attendee Notification (You registered for an event) ---
    {
        "code": "activity.event_registration_confirmed", "channel": "in_app", "language": "en",
        "subject": "Registration Confirmed", 
        "body": "You are successfully registered for {event_title}.",
        "variables": ["event_title"],
    },
    {
        "code": "activity.event_registration_confirmed", "channel": "email", "language": "en",
        "subject": "Registration Confirmed: {event_title}", 
        "body": "Hello,\n\nYou are successfully registered for {event_title}. We look forward to seeing you there!\n\nYou can view your ticket in your dashboard.",
        "variables": ["event_title"],
    },
    {
        "code": "activity.event_registration_confirmed", "channel": "telegram", "language": "en",
        "subject": None, 
        "body": "✅ *Registration Confirmed*\n\nYou are registered for *{event_title}*.",
        "variables": ["event_title"],
    },
    {
        "code": "activity.event_registration_confirmed", "channel": "sms", "language": "en",
        "subject": None, 
        "body": "You are registered for {event_title}. See you there!",
        "variables": ["event_title"],
    },

    # --- Certificate Issued Notification ---
    {
        "code": "event.certificate_issued", "channel": "in_app", "language": "en",
        "subject": "Certificate Issued", 
        "body": "Your certificate for {event_title} is now available.",
        "variables": ["event_title"],
    },
    {
        "code": "event.certificate_issued", "channel": "email", "language": "en",
        "subject": "Your Certificate for {event_title}", 
        "body": "Congratulations! Your attendance certificate for {event_title} is ready to download.",
        "variables": ["event_title"],
    },

]


def run() -> None:
    coll = get_collection(Collections.NOTIFICATION_TEMPLATES)
    now = utcnow()
    inserted = 0
    skipped = 0

    for t in TEMPLATES:
        existing = coll.find_one({
            "code": t["code"],
            "channel": t["channel"],
            "language": t["language"],
        })
        if existing:
            coll.update_one(
                {"_id": existing["_id"]},
                {"$set": {
                    "subject": t.get("subject"),
                    "body": t["body"],
                    "variables": t.get("variables", []),
                    "updated_at": now,
                }},
            )
            skipped += 1
            continue

        coll.insert_one({
            "_id": new_object_id(),
            "code": t["code"],
            "channel": t["channel"],
            "language": t["language"],
            "subject": t.get("subject"),
            "body": t["body"],
            "variables": t.get("variables", []),
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        })
        inserted += 1

    total = coll.count_documents({})
    print(f"✅ Notification templates: +{inserted} new, {skipped} updated, total {total}")


if __name__ == "__main__":
    MongoDB.init(
        uri=os.getenv("MONGO_URI"), 
        db_name=os.getenv("MONGO_DB_NAME", "catchy_finote_hig")
    )
    run()