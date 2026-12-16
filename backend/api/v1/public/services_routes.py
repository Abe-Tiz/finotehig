from flask import Blueprint, request
from core.response import success, error
from services.public import service_offering_service

services_bp = Blueprint('public_services', __name__, url_prefix='/api/v1/public/services')


@services_bp.get('')
def list_services():
    try:
        return success(service_offering_service.list_offerings(
            lawyer_id=request.args.get('lawyer_id'),
            search=request.args.get('search'),
            limit=int(request.args.get('limit', 100)),
        ))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@services_bp.get('/<offering_id>')
def get_service(offering_id):
    try:
        doc = service_offering_service.get_offering(offering_id)
        if not doc:
            return error(code='not_found', message='Offering not found', status=404)
        return success(doc)
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)