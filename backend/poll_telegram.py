import os
import time
import json
import urllib.request
import urllib.parse
from dotenv import load_dotenv

load_dotenv()

from app import create_app
from core.database import get_collection
from core.collections import Collections
from bson import ObjectId

TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
BASE_URL = f"https://api.telegram.org/bot{TOKEN}" if TOKEN else ""

def make_request(url, payload=None):
    """Uses urllib to bypass Eventlet's monkey-patching of requests"""
    try:
        if payload:
            data = json.dumps(payload).encode('utf-8')
            req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
        else:
            req = urllib.request.Request(url)
            
        with urllib.request.urlopen(req, timeout=40) as response:
            return json.loads(response.read().decode())
    except Exception as e:
        print(f"Network error: {e}")
        return {"ok": False}

def send_telegram_message(chat_id, text):
    if not TOKEN:
        raise RuntimeError("TELEGRAM_BOT_TOKEN is not set in environment/.env")
    make_request(f"{BASE_URL}/sendMessage", {
        "chat_id": chat_id, 
        "text": text, 
        "parse_mode": "Markdown"
    })

def process_update(update):
    if "message" in update:
        chat_id = str(update["message"]["chat"]["id"])
        text = update["message"].get("text", "")
        
        if text.startswith("/start"):
            parts = text.split(" ")
            if len(parts) > 1:
                platform_user_id = parts[1] 
                print(f"[POLL] Linking Telegram chat {chat_id} to User {platform_user_id}")
                
                try:
                    users = get_collection(Collections.USERS)
                    users.update_one(
                        {"_id": ObjectId(platform_user_id)},
                        {"$set": {"telegram_chat_id": chat_id}}
                    )
                    print("✅ Saved to database!")
                    
                    send_telegram_message(
                        chat_id=chat_id, 
                        text="✅ *Success!* Your account is now linked to Catchy Finote-hig."
                    )
                except Exception as e:
                    print(f"❌ Database error: {e}")

if __name__ == "__main__":
    if not TOKEN:
        raise RuntimeError("TELEGRAM_BOT_TOKEN environment variable is required.")
    # Initialize DB
    app = create_app()
    
    print("🤖 Telegram Polling Started (Using urllib)...")
    offset = 0
    
    with app.app_context():
        while True:
            try:
                # Use urllib to bypass Eventlet
                data = make_request(f"{BASE_URL}/getUpdates?offset={offset}&timeout=30")
                
                if data.get("ok") and data.get("result"):
                    for update in data["result"]:
                        process_update(update)
                        offset = update["update_id"] + 1
                elif not data.get("ok"):
                    time.sleep(2)
                        
            except Exception as e:
                print(f"Polling error: {e}")
                time.sleep(3)