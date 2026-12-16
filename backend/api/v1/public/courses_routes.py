from flask import Blueprint, request
from core.response import success, error
from services.public import course_service

courses_bp = Blueprint('public_courses', __name__, url_prefix='/api/v1/public/courses')


@courses_bp.get('')
def list_courses():
    try:
        cle = request.args.get('cle', '').lower() == 'true'
        return success(course_service.list_courses(
            audience=request.args.get('audience'),
            cle=cle,
            search=request.args.get('search'),
            limit=int(request.args.get('limit', 100)),
        ))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@courses_bp.get('/verify/<code>')
def verify_certificate(code):
    try:
        return success(course_service.verify_certificate(code))
    except Exception:
        return success({'valid': False})


@courses_bp.get('/<course_id>')
def get_course(course_id):
    try:
        doc = course_service.get_course(course_id)
        if not doc:
            return error(code='not_found', message='Course not found', status=404)
        return success(doc)
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)