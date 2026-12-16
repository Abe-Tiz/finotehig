"""
Catchy Finote-hig — Public (unauthenticated) endpoints.

Powers the public marketing website. Never requires auth, never returns PII,
always uses the { success, data } envelope.
"""

from flask import Blueprint, jsonify

from core.database import get_db
from services.public_stats import get_public_stats

public_bp = Blueprint('public', __name__, url_prefix='/api/v1/public')


# -----------------------------------------------------------------------------
# GET /api/v1/public/stats
# -----------------------------------------------------------------------------
@public_bp.get('/stats')
def stats():
    try:
        db = get_db()
        data = get_public_stats(db)
        return jsonify({'success': True, 'data': data}), 200
    except Exception as e:
        # Never break the public home page.
        return jsonify({
            'success': True,
            'data': {
                'verified_lawyers': 0,
                'total_lawyers': 0,
                'citizens_served': 0,
                'consultations_completed': 0,
                'appointments_completed': 0,
                'cases_handled': 0,
                'average_rating': None,
                'total_reviews': 0,
                'total_events': 0,
                'total_courses': 0,
                'updated_at': None,
                'error_debug': str(e),
            },
        }), 200


# -----------------------------------------------------------------------------
# GET /api/v1/public/config
# -----------------------------------------------------------------------------
PUBLIC_SETTINGS_KEYS = {
    'app_name', 'contact_email', 'contact_phone', 'address',
    'social_facebook', 'social_twitter', 'social_linkedin', 'social_youtube',
    'currency', 'vat_rate', 'default_language', 'supported_languages',
}


@public_bp.get('/config')
def config():
    try:
        db = get_db()
        rows = list(db.settings.find({
            'category': {'$in': ['branding', 'general', 'tax']},
            'key':      {'$in': list(PUBLIC_SETTINGS_KEYS)},
        }))
        m = {r['key']: r.get('value') for r in rows}
        return jsonify({
            'success': True,
            'data': {
                'app_name':      m.get('app_name') or 'Catchy Finote-hig',
                'contact_email': m.get('contact_email') or 'hello@catchyfinote.com',
                'contact_phone': m.get('contact_phone') or None,
                'address':       m.get('address') or None,
                'currency':      m.get('currency') or 'ETB',
                'vat_rate':      m.get('vat_rate', 0.15),
                'default_language': m.get('default_language') or 'en',
                'supported_languages': m.get('supported_languages') or ['en', 'am'],
                'social': {
                    'facebook': m.get('social_facebook'),
                    'twitter':  m.get('social_twitter'),
                    'linkedin': m.get('social_linkedin'),
                    'youtube':  m.get('social_youtube'),
                },
            },
        }), 200
    except Exception:
        return jsonify({'success': True, 'data': {}}), 200


# -----------------------------------------------------------------------------
# GET /api/v1/public/guides
# -----------------------------------------------------------------------------
@public_bp.get('/guides')
def guides_list():
    try:
        db = get_db()
        rows = list(
            db.guides.find({'published': True}, {'body': 0})
                     .sort('updated_at', -1)
                     .limit(50)
        )
        for r in rows:
            r['_id'] = str(r['_id'])
        return jsonify({'success': True, 'data': rows}), 200
    except Exception:
        return jsonify({'success': True, 'data': []}), 200


# -----------------------------------------------------------------------------
# GET /api/v1/public/guides/<slug>
# -----------------------------------------------------------------------------
@public_bp.get('/guides/<slug>')
def guide_detail(slug):
    try:
        db = get_db()
        g = db.guides.find_one({'slug': slug, 'published': True})
        if not g:
            return jsonify({
                'success': False,
                'error': {'code': 'not_found', 'message': 'Guide not found'},
            }), 404
        g['_id'] = str(g['_id'])
        return jsonify({'success': True, 'data': g}), 200
    except Exception:
        return jsonify({
            'success': False,
            'error': {'code': 'internal_error', 'message': 'Could not load guide'},
        }), 500
