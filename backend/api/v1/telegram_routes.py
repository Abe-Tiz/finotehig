from flask import Blueprint, request, g
from core.response import success
from core.database import get_collection
from core.collections import Collections
from core.permissions import require_authentication # ★ Import this
from bson import ObjectId

bp = Blueprint("telegram", __name__)

@bp.post("/webhook")
def telegram_webhook():
    data = request.json
    if "message" in data:
        chat_id = str(data["message"]["chat"]["id"])
        text = data["message"].get("text", "")
        
        if text.startswith("/start"):
            parts = text.split(" ")
            if len(parts) > 1:
                platform_user_id = parts[1]
                users = get_collection(Collections.USERS)
                users.update_one(
                    {"_id": ObjectId(platform_user_id)},
                    {"$set": {"telegram_chat_id": chat_id}}
                )
                from integrations.telegram import get_telegram_provider
                get_telegram_provider().send(
                    chat_id=chat_id, 
                    text="✅ *Success!* Your account is now linked to Catchy Finote-hig."
                )
    return {"ok": True}

@bp.post("/link")
@require_authentication # ★ FIX: Ensure only logged-in users can generate a link
def generate_link():
    user_id = g.current_user["id"] # ★ FIX: Grab the ID securely from the token
    bot_username = "FinoteHigbot" # Change to your actual bot username
    
    link = f"https://t.me/{bot_username}?start={user_id}"
    return success({"telegram_link": link})