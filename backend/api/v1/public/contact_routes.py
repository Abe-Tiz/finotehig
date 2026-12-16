"""Public contact form submissions."""
import re

from flask import Blueprint, request

from core.collections import Collections
from core.database import get_collection
from core.exceptions import ValidationError
from core.response import created
from models.base import utcnow


contact_bp = Blueprint("public_contact", __name__, url_prefix="/api/v1/public")
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


@contact_bp.post("/contact-messages")
def submit_contact_message():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")

    name = str(body.get("name") or "").strip()
    email = str(body.get("email") or "").strip().lower()
    subject = str(body.get("subject") or "").strip()
    message = str(body.get("message") or "").strip()
    if not name or len(name) > 120:
        raise ValidationError("Name is required and must be at most 120 characters.")
    if not EMAIL_RE.match(email) or len(email) > 254:
        raise ValidationError("Enter a valid email address.")
    if not subject or len(subject) > 200:
        raise ValidationError("Subject is required and must be at most 200 characters.")
    if not message or len(message) > 10000:
        raise ValidationError("Message is required and must be at most 10000 characters.")

    now = utcnow()
    result = get_collection(Collections.CONTACT_MESSAGES).insert_one({
        "name": name,
        "email": email,
        "subject": subject,
        "message": message,
        "status": "new",
        "replies": [],
        "created_at": now,
        "updated_at": now,
    })
    return created({"id": str(result.inserted_id)}, message="Your message has been sent.")
