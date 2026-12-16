from flask import Blueprint, g, request
from core.response import success, created
from core.permissions import require_permission
from core.exceptions import ValidationError
from models.notification_template import list_templates, upsert_template, delete_template
from services.notification_service import _render 

bp = Blueprint("notification_templates", __name__)

@bp.get("")
@require_permission("setting.read")
def get_templates():
    search = request.args.get("search")
    channel = request.args.get("channel")
    return success(list_templates(search=search, channel=channel))

@bp.post("")
@require_permission("setting.update")
def create_or_update_template():
    data = request.get_json()
    if not data.get("code") or not data.get("channel") or not data.get("language"):
        raise ValidationError("code, channel, and language are required.")
    
    doc = upsert_template(data, g.current_user["id"])
    doc["_id"] = str(doc["_id"])
    return created(doc)

@bp.delete("/<template_id>")
@require_permission("setting.update")
def delete_template_route(template_id):
    success_deleted = delete_template(template_id)
    if not success_deleted:
        raise ValidationError("Template not found.")
    return success({"deleted": True})

@bp.post("/preview")
@require_permission("setting.read")
def preview_template():
    """Renders the template with dummy data to preview the output."""
    data = request.get_json()
    subject = data.get("subject", "")
    body = data.get("body", "")
    
    # Dummy payload for previewing variables
    payload = {
        "actor_name": "Abebe Bikila",
        "entity_name": "Contract Dispute #102",
        "lawyer_name": "Jane Doe",
        "date": "Oct 25, 2026",
        "time": "10:00 AM",
        "amount": "1500.00",
        "currency": "ETB",
        "status": "in_progress",
        "reason": "Client requested cancellation",
        "case_number": "CASE-2026-001"
    }
    
    return success({
        "preview_subject": _render(subject, payload),
        "preview_body": _render(body, payload)
    })