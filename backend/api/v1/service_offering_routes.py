"""Service offerings routes — SRS FR-149 → FR-153."""

from flask import Blueprint, g, request,send_file

from core.exceptions import ValidationError, PermissionDeniedError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.service_offering_schema import (
    OfferingCreateSchema, OfferingUpdateSchema,
    ServiceRequestCreateSchema, ServiceRequestStatusSchema,
)
from services import service_offering_service as svc
import os


bp = Blueprint("service_offerings", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


@bp.get("")
@require_permission("service_offering.read")
def browse():
    return success(svc.browse_offerings(
        lawyer_id=request.args.get("lawyer_id"),
        category_id=request.args.get("category_id"),
        search=request.args.get("search"),
    ))


@bp.post("")
@require_permission("service_offering.create")
def create_offering():
    data = OfferingCreateSchema().load(_json())
    return created(svc.create_new_offering(lawyer_id=g.current_user["id"], data=data))


@bp.get("/<offering_id>")
@require_permission("service_offering.read")
def detail(offering_id):
    return success(svc.offering_detail(offering_id=offering_id))


@bp.patch("/<offering_id>")
@require_permission("service_offering.update")
def edit(offering_id):
    data = OfferingUpdateSchema().load(_json(), partial=True)
    return success(svc.edit_offering(
        offering_id=offering_id, updates=data,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.delete("/<offering_id>")
@require_permission("service_offering.delete")
def deactivate(offering_id):
    svc.deactivate(offering_id=offering_id, actor_id=g.current_user["id"], roles=_roles())
    return success(message="Deactivated.")


@bp.post("/<offering_id>/requests")
@require_permission("service_request.create")
def place_request(offering_id):
    data = ServiceRequestCreateSchema().load(_json())
    return created(svc.place_request(
        offering_id=offering_id, customer_id=g.current_user["id"], data=data,
    ))


@bp.get("/requests/me")
@require_authentication
def my_requests():
    return success(svc.my_requests(user_id=g.current_user["id"], roles=_roles()))


@bp.get("/requests/<request_id>")
@require_authentication
def request_detail(request_id):
    return success(svc.request_detail(
        request_id=request_id, actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.patch("/requests/<request_id>/status")
@require_authentication
def update_status(request_id):
    data = ServiceRequestStatusSchema().load(_json())
    return success(svc.update_request_status(
        request_id=request_id, 
        status=data["status"],
        # ★ FIX: Pass all the extra fields from the payload
        reason=data.get("reason"),
        deliverable_url=data.get("deliverable_url"),
        rating=data.get("rating"),
        review=data.get("review"),
        actor_id=g.current_user["id"], 
        roles=_roles(),
    ))


@bp.get("/stats")
@require_authentication
def get_service_stats():
    user_id = g.current_user["id"]
    roles = g.current_user.get("roles", [])
    
    if "lawyer" not in roles and "admin" not in roles:
        raise PermissionDeniedError("Only lawyers can view these stats.")
        
    stats = svc.get_lawyer_service_stats(lawyer_id=user_id)
    return success(stats)


@bp.post("/requests/<request_id>/deliver")
@require_authentication
def deliver_service(request_id):
    if "file" not in request.files:
        raise ValidationError("No file provided.")
    
    file = request.files["file"]
    # Upload file and get URL
    url = svc.upload_deliverable(request_id=request_id, file_obj=file, filename=file.filename)
    
    # Update status to delivered and save the URL
    return success(svc.update_request_status(
        request_id=request_id, 
        status="delivered", 
        deliverable_url=url,
        actor_id=g.current_user["id"], 
        roles=_roles(),
    ))





@bp.get("/requests/<request_id>/file")
@require_authentication
def get_deliverable_file(request_id):
    r = svc.find_request(request_id)
    if not r:
        raise ValidationError("Request not found.")
        
    # Security check: Only the customer or lawyer involved can view it
    if str(r["customer_id"]) != str(g.current_user["id"]) and str(r["lawyer_id"]) != str(g.current_user["id"]) and "admin" not in _roles():
        raise PermissionDeniedError("Access denied.")

    file_url = r.get("deliverable_url")
    if not file_url:
        raise ValidationError("No deliverable file uploaded yet.")

    # The file_url is stored like "/static/uploads/deliverables/filename.pdf"
    # We need to strip the leading slash to make it a relative path for the OS
    file_path = file_url.lstrip("/")
    
    if not os.path.exists(file_path):
        raise ValidationError("Physical file not found on server.")

    # ?download=true forces download, otherwise it opens inline for viewing
    download = request.args.get("download", "false").lower() == "true"
    
    return send_file(
        file_path, 
        as_attachment=download, 
        download_name=f"Deliverable_{r['_id']}.pdf",
        mimetype='application/pdf'
    )