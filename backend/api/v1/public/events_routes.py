from flask import Blueprint, request
from core.response import success, error
from services.public import event_service

events_bp = Blueprint('public_events', __name__, url_prefix='/api/v1/public/events')


@events_bp.get('')
def list_events():
    try:
        return success(event_service.list_events(
            event_type=request.args.get('event_type'),
            mode=request.args.get('mode'),
            limit=int(request.args.get('limit', 200)),
        ))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@events_bp.get('/<event_id>')
def get_event(event_id):
    try:
        doc = event_service.get_event(event_id)
        if not doc:
            return error(code='not_found', message='Event not found', status=404)
        return success(doc)
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)