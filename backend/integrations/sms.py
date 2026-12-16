import os
from core.logger import get_logger
from core.audit import write_audit
from afromessage import AfroMessage

log = get_logger(__name__)

def _format_phone_number(phone: str) -> str:
    """
    Safely formats Ethiopian phone numbers to E.164 (e.g., +251912345678).
    AfroMessage strictly requires the +251 prefix.
    """
    if not phone:
        log.warning("Phone formatting failed: Input phone number is empty.")
        return ""
    
    original = phone
    
    # Remove any spaces, dashes, or parentheses
    phone = "".join(filter(str.isdigit, str(phone)))
    
    if phone.startswith("0"):
        formatted = "+251" + phone[1:]
    elif phone.startswith("251"):
        formatted = "+" + phone
    elif not phone.startswith("+"):
        formatted = "+251" + phone
    else:
        formatted = "+" + phone
        
    if original != formatted:
        log.debug(f"Phone formatted: '{original}' -> '{formatted}'")
        
    return formatted

def _audit_sms_event(action: str, phone: str, after_state: dict):
    """
    Helper to safely write SMS audit logs without breaking the sending process.
    """
    try:
        write_audit(
            module="sms",
            action=action,
            entity_type="phone",
            entity_id=phone,
            after_state=after_state,
            actor_id=None,
        )
    except Exception as e:
        log.warning(f"Failed to write SMS audit log to DB: {e}")

def get_sms_provider():
    """
    Returns a configured AfroMessage SMS provider.
    Falls back to a Mock provider if credentials are missing (for local dev).
    """
    identifier_id = os.getenv("AFROMESSAGE_IDENTIFIER_ID")
    sender_name = os.getenv("AFROMESSAGE_SENDER_NAME")
    auth_token = os.getenv("AFROMESSAGE_AUTH_TOKEN")

    # Fallback to Mock if environment variables are missing
    if not all([identifier_id, sender_name, auth_token]):
        log.warning(" AfroMessage credentials missing from .env. Using MockSMSProvider.")
        
        class MockSMSProvider:
            def send(self, to, body):
                print(f"[MOCK SMS SENT] To: {to} | Body: {body}")
                log.info(f"Mock SMS sent to {to} (no real API call made).")
                
                #  Audit Log for Mock
                _audit_sms_event("sms_sent_mock", to, {
                    "provider_ref": "mock_sms_456",
                    "environment": "development"
                })
                
                return {"success": True, "provider_ref": "mock_sms_456"}
                
        return MockSMSProvider()

    log.info(" AfroMessage credentials found. Initializing Real SMS Provider.")
    
    # Real Provider
    class AfroMessageProvider:
        def __init__(self):
            self.client = AfroMessage(
                IdentifierId=identifier_id,
                senderName=sender_name,
                auth_token=auth_token
                # callbackUrl="https://catchyfinotehig.com/webhook-path" 
            )



        def send(self, to: str, body: str) -> dict:
            log.info(f"Triggering SMS send to '{to}'...")
            formatted_to = _format_phone_number(to)
            if not formatted_to:
                return {"success": False, "error": "Invalid phone number"}

            try:
                response = self.client.sendMessage(to=formatted_to, message=body)
                data = response.json()

                #  Check both HTTP status and the 'acknowledge' field
                if response.status_code == 200 and data.get("acknowledge") == "success":
                    # The actual message ID is usually nested inside 'response'
                    ref = data.get("response", {}).get("message_id", "sent_successfully")
                    
                    log.info(f" SMS Successfully Sent to {formatted_to} | Ref: {ref}")
                    _audit_sms_event("sms_sent", formatted_to, {"provider_ref": ref})
                    return {"success": True, "provider_ref": ref}

                # ❌ If we reach here, the API rejected it (e.g., invalid sender)
                error_msg = data.get("response", "Unknown API rejection reason")
                log.error(f" AfroMessage Rejected SMS | Status: {response.status_code} | {error_msg}")
                _audit_sms_event("sms_failed", formatted_to, {"error": str(error_msg)})
                return {"success": False, "error": str(error_msg)}

            except Exception as exc:
                log.exception(f" AfroMessage exception for {formatted_to}")
                return {"success": False, "error": str(exc)}





    
    
    return AfroMessageProvider()