"""Celery task — delivers queued notifications (FR-134, FR-135)."""
from datetime import datetime, timezone
from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger
from integrations.email import get_email_provider
from integrations.sms import get_sms_provider
from integrations.telegram import get_telegram_provider # ★ NEW
from jobs.celery_app import celery



log = get_logger(__name__)
BATCH_SIZE = 100

def _render_template(templates_coll, code: str, language: str, payload: dict, fallback_title: str = "", fallback_body: str = "") -> dict:
    tpl = templates_coll.find_one({"code": code, "language": language, "is_active": True})
    if not tpl:
        tpl = templates_coll.find_one({"code": code, "language": "en", "is_active": True})
    if not tpl:
        return {"subject": fallback_title or code, "body": fallback_body or str(payload)}

    def _sub(s: str) -> str:
        out = s or ""
        for k, v in (payload or {}).items():
            out = out.replace("{" + k + "}", str(v))
        return out

    return {
        "subject": _sub(tpl.get("subject") or fallback_title),
        "body": _sub(tpl.get("body") or fallback_body),
    }



@celery.task(name="jobs.notification_dispatcher.deliver_queued", bind=True, max_retries=2)
def deliver_queued(self) -> int:
    notifications = get_collection(Collections.NOTIFICATIONS)
    users = get_collection(Collections.USERS)
    templates = get_collection(Collections.NOTIFICATION_TEMPLATES)

    # Exclude "in_app" because those are delivered instantly via WebSocket
    cursor = notifications.find({"status": "queued", "channel": {"$in": ["email", "sms", "telegram"]}}).limit(BATCH_SIZE)
    delivered = 0

    for n in cursor:
        #  1. FETCH THE USER FROM THE USERS TABLE
        user = users.find_one({"_id": n["recipient_id"]})
        
        if not user:
            notifications.update_one({"_id": n["_id"]}, {"$set": {"status": "failed", "failure_reason": "User not found"}})
            continue

        channel = n.get("channel", "email")
        try:
            # 2. Strictly look up the template for THIS specific channel
            tpl = templates.find_one({
                "code": n["template_code"],
                "channel": channel,
                "language": user.get("preferred_language", "en"),
                "is_active": True
            })
            
            # Fallback to English for the specific channel if translation is missing
            if not tpl:
                tpl = templates.find_one({
                    "code": n["template_code"],
                    "channel": channel,
                    "language": "en",
                    "is_active": True
                })

            if not tpl:
                raise ValueError(f"Template not found for {n['template_code']} on {channel}")

            # Render using the strict channel template
            def _sub(s: str) -> str:
                out = s or ""
                for k, v in (n.get("payload") or {}).items():
                    out = out.replace("{" + k + "}", str(v))
                return out

            rendered_subject = _sub(tpl.get("subject", ""))
            rendered_body = _sub(tpl.get("body", ""))

            success = False
            provider_ref = None
            failure_reason = None

            # 3. DISPATCH TO THE CORRECT PROVIDER
            if channel == "email":
                provider = get_email_provider()
                if not provider or not user.get("email"):
                    raise ValueError("email_provider_unavailable_or_no_address")
                r = provider.send(to=user["email"], subject=rendered_subject, html=f"<div>{rendered_body}</div>", text=rendered_body)
                success, provider_ref = r.get("success"), r.get("provider_ref")

            elif channel == "sms":
                provider = get_sms_provider()
                #  4. EXTRACT THE PHONE NUMBER HERE
                phone_number = user.get("phone")
                
                if not provider or not phone_number:
                    raise ValueError("sms_provider_unavailable_or_no_phone")
                
                # Send via AfroMessage (phone formatting is handled inside integrations/sms.py)
                r = provider.send(to=phone_number, body=rendered_body[:320])
                success, provider_ref = r.get("success"), r.get("provider_ref")
                
                if not success:
                    failure_reason = r.get("error", "SMS Provider rejected message")

            elif channel == "telegram":
                provider = get_telegram_provider()
                chat_id = user.get("telegram_chat_id")
                if not provider or not chat_id:
                    raise ValueError("telegram_provider_unavailable_or_no_chat_id")
                
                message_text = f"*{rendered_subject}*\n\n{rendered_body}" if rendered_subject else rendered_body
                r = provider.send(chat_id=chat_id, text=message_text)
                success, provider_ref = r.get("success"), r.get("provider_ref")

            # 5. UPDATE DATABASE STATUS
            if success:
                notifications.update_one(
                    {"_id": n["_id"]},
                    {"$set": {"status": "sent", "sent_at": datetime.now(timezone.utc), "provider_ref": provider_ref}},
                )
                delivered += 1
            else:
                notifications.update_one(
                    {"_id": n["_id"]},
                    {"$set": {"status": "failed", "failure_reason": failure_reason or "Provider rejected the message"}},
                )

        except Exception as e:
            log.exception("Delivery failed for notification %s: %s", n["_id"], e)
            notifications.update_one(
                {"_id": n["_id"]},
                {"$set": {"status": "failed", "failure_reason": str(e)}},
            )

    log.info("Notification dispatcher: delivered=%d", delivered)
    return delivered


# @celery.task(name="jobs.notification_dispatcher.deliver_queued", bind=True, max_retries=2)
# def deliver_queued(self) -> int:
#     notifications = get_collection(Collections.NOTIFICATIONS)
#     users = get_collection(Collections.USERS)
#     templates = get_collection(Collections.NOTIFICATION_TEMPLATES)

#     cursor = notifications.find({"status": "queued", "channel": {"$in": ["email", "sms", "telegram"]}}).limit(BATCH_SIZE)
#     delivered = 0

#     for n in cursor:
#         user = users.find_one({"_id": n["recipient_id"]})
#         if not user:
#             notifications.update_one({"_id": n["_id"]}, {"$set": {"status": "failed", "failure_reason": "User not found"}})
#             continue

#         channel = n.get("channel", "email")
#         try:
#             # ★ FIX: Strictly look up the template for THIS specific channel
#             tpl = templates.find_one({
#                 "code": n["template_code"],
#                 "channel": channel, # ← Force match on telegram/email/sms
#                 "language": user.get("preferred_language", "en"),
#                 "is_active": True
#             })
            
#             # Fallback to English for the specific channel if translation is missing
#             if not tpl:
#                 tpl = templates.find_one({
#                     "code": n["template_code"],
#                     "channel": channel,
#                     "language": "en",
#                     "is_active": True
#                 })

#             if not tpl:
#                 raise ValueError(f"Template not found for {n['template_code']} on {channel}")

#             # Render using the strict channel template
#             def _sub(s: str) -> str:
#                 out = s or ""
#                 for k, v in (n.get("payload") or {}).items():
#                     out = out.replace("{" + k + "}", str(v))
#                 return out

#             rendered_subject = _sub(tpl.get("subject", ""))
#             rendered_body = _sub(tpl.get("body", ""))

#             success = False
#             provider_ref = None

#             if channel == "email":
#                 provider = get_email_provider()
#                 if not provider or not user.get("email"):
#                     raise ValueError("email_provider_unavailable_or_no_address")
#                 r = provider.send(to=user["email"], subject=rendered_subject, html=f"<div>{rendered_body}</div>", text=rendered_body)
#                 success, provider_ref = r.get("success"), r.get("provider_ref")

#             elif channel == "sms":
#                 provider = get_sms_provider()
#                 if not provider or not user.get("phone"):
#                     raise ValueError("sms_provider_unavailable_or_no_phone")
#                 r = provider.send(to=user["phone"], body=rendered_body[:320])
#                 success, provider_ref = r.get("success"), r.get("provider_ref")

#             elif channel == "telegram":
#                 provider = get_telegram_provider()
#                 chat_id = user.get("telegram_chat_id")
#                 if not provider or not chat_id:
#                     raise ValueError("telegram_provider_unavailable_or_no_chat_id")
                
#                 # Combine subject and body for Telegram
#                 message_text = f"{rendered_subject}\n\n{rendered_body}" if rendered_subject else rendered_body
#                 r = provider.send(chat_id=chat_id, text=message_text)
#                 success, provider_ref = r.get("success"), r.get("provider_ref")

#             if success:
#                 notifications.update_one(
#                     {"_id": n["_id"]},
#                     {"$set": {"status": "sent", "sent_at": datetime.now(timezone.utc), "provider_ref": provider_ref}},
#                 )
#                 delivered += 1
#             else:
#                 notifications.update_one(
#                     {"_id": n["_id"]},
#                     {"$set": {"status": "failed", "failure_reason": "Provider rejected the message"}},
#                 )

#         except Exception as e:
#             log.exception("Delivery failed for notification %s: %s", n["_id"], e)
#             notifications.update_one(
#                 {"_id": n["_id"]},
#                 {"$set": {"status": "failed", "failure_reason": str(e)}},
#             )

#     log.info("Notification dispatcher: delivered=%d", delivered)
#     return delivered


    
@celery.task(name="jobs.notification_dispatcher.deliver_queued", bind=True, max_retries=2)
def deliver_queued(self) -> int:
    notifications = get_collection(Collections.NOTIFICATIONS)
    users = get_collection(Collections.USERS)
    templates = get_collection(Collections.NOTIFICATION_TEMPLATES)

    # Exclude "in_app" because those are delivered instantly via WebSocket in notification_service.py
    cursor = notifications.find({"status": "queued", "channel": {"$in": ["email", "sms", "telegram"]}}).limit(BATCH_SIZE)
    delivered = 0

    for n in cursor:
        user = users.find_one({"_id": n["recipient_id"]})
        if not user:
            notifications.update_one({"_id": n["_id"]}, {"$set": {"status": "failed", "failure_reason": "User not found"}})
            continue

        channel = n.get("channel", "email")
        try:
            # 1. Render Template
            rendered = _render_template(
                templates, n["template_code"], user.get("preferred_language", "en"),
                n.get("payload") or {}, fallback_title=n.get("title", ""), fallback_body=n.get("body", "")
            )
            
            success = False
            provider_ref = None
            failure_reason = None

            # 2. Dispatch to specific Provider
            if channel == "email":
                provider = get_email_provider()
                if not provider or not user.get("email"):
                    raise ValueError("email_provider_unavailable_or_no_address")
                r = provider.send(to=user["email"], subject=rendered["subject"], html=f"<div>{rendered['body']}</div>", text=rendered["body"])
                success, provider_ref = r.get("success"), r.get("provider_ref")

            elif channel == "sms":
                provider = get_sms_provider()
                if not provider or not user.get("phone"):
                    raise ValueError("sms_provider_unavailable_or_no_phone")
                r = provider.send(to=user["phone"], body=rendered["body"][:320])
                success, provider_ref = r.get("success"), r.get("provider_ref")

            # ★ NEW: TELEGRAM DISPATCHER
            elif channel == "telegram":
                provider = get_telegram_provider()
                chat_id = user.get("telegram_chat_id")
                if not provider or not chat_id:
                    raise ValueError("telegram_provider_unavailable_or_no_chat_id")
                
                # Telegram uses Markdown formatting
                message_text = f"*{rendered['subject']}*\n\n{rendered['body']}"
                r = provider.send(chat_id=chat_id, text=message_text)
                success, provider_ref = r.get("success"), r.get("provider_ref")

            # 3. Update Database Status
            if success:
                notifications.update_one(
                    {"_id": n["_id"]},
                    {"$set": {"status": "sent", "sent_at": datetime.now(timezone.utc), "provider_ref": provider_ref}},
                )
                delivered += 1
            else:
                notifications.update_one(
                    {"_id": n["_id"]},
                    {"$set": {"status": "failed", "failure_reason": "Provider rejected the message"}},
                )

        except Exception as e:
            log.exception("Delivery failed for notification %s: %s", n["_id"], e)
            notifications.update_one(
                {"_id": n["_id"]},
                {"$set": {"status": "failed", "failure_reason": str(e)}},
            )

    log.info("Notification dispatcher: delivered=%d", delivered)
    return delivered