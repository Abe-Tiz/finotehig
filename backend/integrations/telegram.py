import os
import requests
from core.logger import get_logger

log = get_logger(__name__)

TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")

def get_telegram_provider():
    class TelegramProvider:
        def __init__(self):
            self.token = TELEGRAM_BOT_TOKEN
           
            self.base_url = f"https://api.telegram.org/bot{self.token}/sendMessage"

        def send(self, chat_id, text):
            if not self.token:
                log.warning("[TELEGRAM MOCK] No bot token provided. Mocking send.")
                return {"success": True, "provider_ref": "mock_tg_123"}

            try:
                payload = {
                    "chat_id": chat_id,
                    "text": text,
                    "parse_mode": "Markdown"
                }
                res = requests.post(self.base_url, json=payload, timeout=10)
                res.raise_for_status()
                data = res.json()
                
                if data.get("ok"):
                    return {"success": True, "provider_ref": str(data["result"]["message_id"])}
                else:
                    return {"success": False, "error": data.get("description")}
                    
            except Exception as e:
                log.error(f"Telegram send failed: {e}")
                return {"success": False, "error": str(e)}
                
    return TelegramProvider()