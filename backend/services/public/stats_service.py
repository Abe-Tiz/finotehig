"""
Public platform counters. Cached 60s. Never raises.

Reads from the correct source collections:
  - verified lawyers  → lawyer_profiles.verification_status = 'verified'
                        + users.status = 'active'
  - citizens served   → distinct cases.customer_id
  - consultations     → consultations.status = 'completed'
  - appointments      → appointments.status = 'completed'
  - cases handled     → cases.status != 'archived'
  - average rating    → ratings.status = 'published', avg(overall_score)
  - events            → events.status = 'published'
  - courses           → courses.status = 'published'
"""

from datetime import datetime, timezone
from .lawyer_verification_gate import (
    count_publicly_visible_lawyers,
    active_lawyer_user_ids,
)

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
        result = list(db.ratings.aggregate([
            {'$match': {'status': 'published',
                        'overall_score': {'$gte': 1, '$lte': 5}}},
            {'$group': {'_id': None, 'avg': {'$avg': '$overall_score'}}},
        ]))
        return round(float(result[0]['avg']), 2) if result else None
    except Exception:
        return None

def _verified_lawyers(db):
    """Publicly visible lawyers — single source of truth via the gate."""
    return count_publicly_visible_lawyers()


def _total_lawyers(db):
    """Active lawyer accounts (verified or not)."""
    try:
        return len(active_lawyer_user_ids())
    except Exception:
        return 0


def get_stats(db, force_refresh=False):
    if not force_refresh and _CACHE['data'] and _CACHE['expires_at'] > time.time():
        return _CACHE['data']

    payload = {
        'verified_lawyers':        int(_verified_lawyers(db)),
        'total_lawyers':           int(_total_lawyers(db)),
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