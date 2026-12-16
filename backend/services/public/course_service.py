"""
Public courses — read-only. Only published. Never raises.
"""

from core.database import get_db
from core.public_helpers import serialize, serialize_list, to_object_id

PUBLIC_COURSE_PROJECTION = {
    '_id': 1,
    'title': 1,
    'title_am': 1,
    'summary': 1,
    'summary_am': 1,
    'description': 1,
    'cover_image_url': 1,
    'instructor_id': 1,
    'target_audience': 1,
    'is_cle_accredited': 1,
    'cle_credit_hours': 1,
    'difficulty': 1,
    'language': 1,
    'is_free': 1,
    'price_minor': 1,
    'currency': 1,
    'tags': 1,
    'learning_outcomes': 1,
    'prerequisites': 1,
    'estimated_duration_minutes': 1,
    'enrollment_count': 1,
    'completion_count': 1,
    'avg_rating': 1,
    'rating_count': 1,
    'status': 1,
    'created_at': 1,
}

PUBLIC_MODULE_PROJECTION = {
    '_id': 1, 'title': 1, 'title_am': 1, 'order_index': 1, 'description': 1,
}

PUBLIC_LESSON_PROJECTION = {
    '_id': 1, 'title': 1, 'title_am': 1, 'content_type': 1,
    'lesson_type': 1, 'duration_seconds': 1, 'order_index': 1, 'is_preview': 1,
    # content_url intentionally omitted for non-preview lessons — locked behind enrollment
}

PUBLIC_INSTRUCTOR_FIELDS = {
    'full_name': 1, 'display_name': 1, 'profile_photo_url': 1, 'user_type': 1,
}

PUBLIC_RATING_PROJECTION = {
    '_id': 1, 'rating': 1, 'review': 1, 'user_name': 1, 'user_type': 1, 'created_at': 1,
}


def _instructor_for(db, instructor_id):
    """Public instructor card: name, photo, headline, bio, specialties."""
    try:
        if not instructor_id:
            return None
        user = db.users.find_one({'_id': to_object_id(instructor_id)}, PUBLIC_INSTRUCTOR_FIELDS)
        if not user:
            return None
        profile = db.lawyer_profiles.find_one({'user_id': to_object_id(instructor_id)}) or {}

        years = profile.get('years_of_experience')
        association = profile.get('bar_association')
        if association and years:
            headline = f"{association} · {years} years of practice"
        elif association:
            headline = association
        elif years:
            headline = f"{years} years of legal practice"
        elif user.get('user_type') == 'lawyer':
            headline = 'Licensed Legal Practitioner'
        else:
            headline = 'Course Instructor'

        specialties = profile.get('specialties') or []
        if not isinstance(specialties, list):
            specialties = []

        return {
            'id': str(user['_id']),
            'name': user.get('full_name') or user.get('display_name') or 'Instructor',
            'photo_url': user.get('profile_photo_url'),
            'headline': headline,
            'bio': profile.get('bio'),
            'specialties': specialties,
            'years_of_experience': years,
            'is_verified': profile.get('verification_status') == 'verified',
            'rating_avg': profile.get('rating_avg'),
            'rating_count': profile.get('rating_count') or 0,
        }
    except Exception:
        return None


def _rating_summary(db, course_id):
    """Aggregate rating distribution for a course. Never raises."""
    empty = {'avg_rating': None, 'rating_count': 0,
             'distribution': {'5': 0, '4': 0, '3': 0, '2': 0, '1': 0}}
    try:
        cid = to_object_id(course_id)
        docs = list(db.course_ratings.find({'course_id': cid}, {'rating': 1}))
        if not docs:
            return empty
        dist = {'5': 0, '4': 0, '3': 0, '2': 0, '1': 0}
        total = 0
        for d in docs:
            score = int(d.get('rating') or 5)
            score = min(5, max(1, score))
            dist[str(score)] += 1
            total += score
        return {
            'avg_rating': round(total / len(docs), 1),
            'rating_count': len(docs),
            'distribution': dist,
        }
    except Exception:
        return empty


def list_courses(audience=None, cle=None, search=None, limit=100):
    try:
        db = get_db()
        q = {'status': 'published'}

        if audience in ('lawyer', 'customer'):
            q['target_audience'] = {'$in': [audience, 'both']}

        if cle is True:
            q['is_cle_accredited'] = True

        if search:
            q['$or'] = [
                {'title':       {'$regex': search, '$options': 'i'}},
                {'description': {'$regex': search, '$options': 'i'}},
            ]

        cursor = (
            db.courses
              .find(q, PUBLIC_COURSE_PROJECTION)
              .sort('created_at', -1)
              .limit(int(limit or 100))
        )
        docs = list(cursor)
        out = []
        for doc in docs:
            item = serialize(doc)
            item['instructor'] = _instructor_for(db, doc.get('instructor_id'))
            out.append(item)
        return out
    except Exception:
        return []


def get_course(course_id):
    try:
        db = get_db()
        oid = to_object_id(course_id)

        doc = db.courses.find_one(
            {'_id': oid, 'status': 'published'},
            PUBLIC_COURSE_PROJECTION,
        )
        if not doc:
            return None

        modules = list(
            db.course_modules
              .find({'course_id': oid}, PUBLIC_MODULE_PROJECTION)
              .sort('order_index', 1)
        )

        modules_out = []
        for m in modules:
            lessons = list(
                db.course_lessons
                  .find({'module_id': m['_id']}, PUBLIC_LESSON_PROJECTION)
                  .sort('order_index', 1)
            )
            m_out = serialize(m)
            m_out['lessons'] = serialize_list(lessons)
            modules_out.append(m_out)

        out = serialize(doc)
        out['modules'] = modules_out
        out['instructor'] = _instructor_for(db, doc.get('instructor_id'))

        recent = list(
            db.course_ratings
              .find({'course_id': oid}, PUBLIC_RATING_PROJECTION)
              .sort('created_at', -1)
              .limit(20)
        )
        out['recent_ratings'] = serialize_list(recent)
        out['rating_summary'] = _rating_summary(db, course_id)
        return out
    except Exception:
        return None


def verify_certificate(code):
    """Return certificate validity + basic info. Never raises."""
    try:
        db = get_db()
        cert = db.course_certificates.find_one({'verification_code': code})
        if not cert:
            return {'valid': False}
        return {
            'valid': True,
            'course': {'title': cert.get('course_title')},
            'holder': {'name': cert.get('holder_name')},
            'cle_credit_hours': cert.get('cle_credit_hours'),
            'issued_at': cert.get('issued_at'),
        }
    except Exception:
        return {'valid': False}
