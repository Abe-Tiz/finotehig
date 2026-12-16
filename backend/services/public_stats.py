"""
Public stats service. Cached for 60s. Never raises.
"""

from datetime import datetime, timezone
import time

_TTL_SECONDS = 60
_CACHE = {'data': None, 'expires_at': 0.0}


def _now_iso():
    return datetime.now(timezone.utc).isoformat()


def _count(coll, query=None):
    try:
        return coll.count_documents(query or {})
    except Exception:
        return 0


def _distinct_len(coll, field, query=None):
    try:
        return len(coll.distinct(field, query or {}))
    except Exception:
        return 0


def _avg_rating(db):
    try:
        pipeline = [
            {'$match': {'status': 'published', 'overall_score': {'$gte': 1, '$lte': 5}}},
            {'$group': {'_id': None, 'avg': {'$avg': '$overall_score'}}},
        ]
        result = list(db.ratings.aggregate(pipeline))
        return round(float(result[0]['avg']), 2) if result else None
    except Exception:
        return None


def _lawyer_verification_counts(db):
    try:
        pipeline = [
            {'$match': {'user_type': 'lawyer'}},
            {'$group': {'_id': '$verification_status', 'count': {'$sum': 1}}},
        ]
        return {r['_id']: r['count'] for r in db.users.aggregate(pipeline)}
    except Exception:
        return {}


def get_public_stats(db, force_refresh=False):
    if not force_refresh and _CACHE['data'] and _CACHE['expires_at'] > time.time():
        return _CACHE['data']

    verif = _lawyer_verification_counts(db)
    verified_lawyers = (
        verif.get('verified', 0)
        or _count(db.users, {'user_type': 'lawyer', 'verification_status': 'verified'})
    )
    total_lawyers = sum(verif.values()) or _count(db.users, {'user_type': 'lawyer'})

    payload = {
        'verified_lawyers':        int(verified_lawyers),
        'total_lawyers':           int(total_lawyers),
        'citizens_served':         int(_distinct_len(db.cases, 'customer_id')),
        'consultations_completed': int(_count(db.consultations, {'status': 'completed'})),
        'appointments_completed':  int(_count(db.appointments,  {'status': 'completed'})),
        'cases_handled':           int(_count(db.cases, {'status': {'$ne': 'archived'}})),
        'average_rating':          _avg_rating(db),
        'total_reviews':           int(_count(db.ratings, {'status': 'published'})),
        'total_events':            int(_count(db.events,  {'status': 'published'})),
        'total_courses':           int(_count(db.courses, {'status': 'published'})),
        'updated_at':              _now_iso(),
    }

    _CACHE['data'] = payload
    _CACHE['expires_at'] = time.time() + _TTL_SECONDS
    return payload

