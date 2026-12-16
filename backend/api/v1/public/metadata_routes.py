from flask import Blueprint
from core.response import success, error
from core.database import get_db
from services.public import stats_service, config_service

metadata_bp = Blueprint('public_metadata', __name__, url_prefix='/api/v1/public')


@metadata_bp.get('/stats')
def stats():
    try:
        db = get_db()
        return success(stats_service.get_stats(db))
    except Exception as e:
        return success({
            'verified_lawyers': 0,
            'citizens_served': 0,
            'consultations_completed': 0,
            'appointments_completed': 0,
            'cases_handled': 0,
            'average_rating': None,
            'updated_at': None,
            'error_debug': str(e),
        })


@metadata_bp.get('/config')
def config():
    return success(config_service.get_config())


# @metadata_bp.get('/guides')
# def guides():
#     return success(guides_service.list_guides())


# @metadata_bp.get('/guides/<slug>')
# def guide(slug):
#     try:
#         g = guides_service.get_guide(slug)
#         if not g:
#             return error(code='not_found', message='Guide not found', status=404)
#         return success(g)
#     except Exception as e:
#         return error(code='internal_error', message=str(e), status=500)


@metadata_bp.get('/payment-toggle')
def payment_toggle():
    try:
        from services import payment_toggle_service
        return success(payment_toggle_service.get_toggle_state())
    except Exception:
        try:
            db = get_db()
            doc = db.settings.find_one({'key': 'payment_toggle:global'}) or db.settings.find_one({'key': 'payment_toggle'}) or {}
            val = doc.get('value')
            global_enabled = val if isinstance(val, bool) else bool(val.get('global', False)) if isinstance(val, dict) else False
            return success({
                'global':       global_enabled,
                'consultation': True,
                'appointment':  True,
                'case_service': True,
                'pilot_mode':   not global_enabled,
            })
        except Exception:
            return success({
                'global': False,
                'consultation': True,
                'appointment': True,
                'case_service': True,
                'pilot_mode': True,
            })


@metadata_bp.get('/categories')
def categories():
    try:
        db = get_db()
        rows = list(db.case_categories.find({}).limit(100))
        for r in rows:
            r['_id'] = str(r['_id'])
        if not rows:
            rows = [
                {'id': 'family',      'name': 'Family & Marriage'},
                {'id': 'labor',       'name': 'Labor & Employment'},
                {'id': 'property',    'name': 'Property & Land'},
                {'id': 'business',    'name': 'Business Registration'},
                {'id': 'contracts',   'name': 'Contracts'},
                {'id': 'criminal',    'name': 'Criminal Defense'},
                {'id': 'inheritance', 'name': 'Inheritance'},
                {'id': 'civil',       'name': 'Civil Disputes'},
            ]
        return success(rows)
    except Exception:
        return success([])