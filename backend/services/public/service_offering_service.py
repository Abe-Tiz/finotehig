"""
Public service offerings — read-only.

Mirrors the platform's service_offering_service but:
- never writes
- never raises
- returns PII-free projection
- restricted to active offerings only
"""

from core.database import get_db
from core.public_helpers import serialize, serialize_list, to_object_id
from core.feature_flags import is_payments_enabled, SCOPE_GLOBAL
from bson.errors import InvalidId

PUBLIC_OFFERING_PROJECTION = {
    '_id': 1,
    'lawyer_id': 1,
    'title': 1,
    'description': 1,
    'pricing_type': 1,
    'price_minor': 1,
    'currency': 1,
    'lead_time_days': 1,
    'deliverable_template_url': 1,
    'terms_of_service': 1,
    'category_id': 1,
    'is_active': 1,
    'created_at': 1,
}




def list_offerings(lawyer_id=None, search=None, limit=100):
    """Public browse of offerings. Includes Lawyer Name, Rating, & Pilot Mode."""
    try:
        db = get_db()
        
        # 1. Check the central payment toggle
        payments_live = is_payments_enabled(SCOPE_GLOBAL)

        match_q = {'is_active': {'$ne': False}}
        if lawyer_id:
            try:
                match_q['lawyer_id'] = to_object_id(lawyer_id)
            except InvalidId:
                pass

        if search:
            match_q['$or'] = [
                {'title':       {'$regex': search, '$options': 'i'}},
                {'description': {'$regex': search, '$options': 'i'}},
            ]

        pipeline = [
            {"$match": match_q},
            {"$lookup": {
                "from": "users",
                "localField": "lawyer_id",
                "foreignField": "_id",
                "as": "lawyer_info"
            }},
            {"$unwind": {"path": "$lawyer_info", "preserveNullAndEmptyArrays": True}},
            {"$addFields": {
                "lawyer_name": "$lawyer_info.full_name",
                "lawyer_rating": "$lawyer_info.rating_avg",
                "lawyer_review_count": "$lawyer_info.rating_count"
            }},
            {"$sort": {"created_at": -1}},
            {"$limit": int(limit or 100)}
        ]

        cursor = db.service_offerings.aggregate(pipeline)
        
        results = []
        for doc in cursor:
            serialized = serialize(doc)
            
            #  2. Inject Pilot Mode state directly into the payload
            serialized['is_free_pilot'] = not payments_live
            if not payments_live:
                serialized['original_price_minor'] = serialized.get('price_minor')
                serialized['price_minor'] = 0 # Force 0 so frontend shows "Free"
                
            results.append(serialized)
            
        return results
    except Exception as e:
        print(f" [BACKEND ERROR] list_offerings: {e}")
        return []




def get_offering(offering_id):
    """Public read of a single offering. Only active. Never raises."""
    try:
        db = get_db()
        doc = db.service_offerings.find_one(
            {'_id': to_object_id(offering_id), 'is_active': {'$ne': False}},
            PUBLIC_OFFERING_PROJECTION,
        )
        return serialize(doc) if doc else None
    except Exception:
        return None