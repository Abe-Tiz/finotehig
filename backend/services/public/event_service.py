from core.database import get_db
from core.public_helpers import serialize_list, to_object_id
from core.collections import Collections 
import logging

log = logging.getLogger(__name__)

PUBLIC_EVENT_PROJECTION = {
    '_id': 1, 'title': 1, 'description': 1, 'event_type': 1, 'mode': 1, 
    'start_at': 1, 'end_at': 1, 'meeting_link': 1, 'capacity': 1, 
    'registration_deadline': 1, 'is_free': 1, 'price_minor': 1, 
    'cover_image_url': 1, 'status': 1, 'organizer_id': 1, 'created_at': 1,
    'venue': 1,
}

def list_events(event_type=None, mode=None, limit=200):
    try:
        db = get_db()
        q = {'status': 'published'}
        if event_type: q['event_type'] = event_type
        if mode:       q['mode'] = mode

        cursor = db.events.find(q, PUBLIC_EVENT_PROJECTION).sort('start_at', 1).limit(int(limit or 200))
        events = list(cursor)

        #  Calculate seats for each event
        event_ids = [e['_id'] for e in events]
        regs_pipeline = [
            {"$match": {"event_id": {"$in": event_ids}, "status": {"$in": ["registered", "attended"]}}},
            {"$group": {"_id": "$event_id", "count": {"$sum": 1}}}
        ]
        reg_counts = {doc['_id']: doc['count'] for doc in db.event_registrations.aggregate(regs_pipeline)}

        for e in events:
            count = reg_counts.get(e['_id'], 0)
            e['registered_count'] = count
            if e.get('capacity'):
                e['available_seats'] = max(0, int(e['capacity']) - count)
            else:
                e['available_seats'] = 'Unlimited'

        return serialize_list(events)
    except Exception as e:
        log.error(f"Error in public list_events: {e}")
        return []

def get_event(event_id):
    try:
        db = get_db()
        doc = db.events.find_one({'_id': to_object_id(event_id), 'status': 'published'}, PUBLIC_EVENT_PROJECTION)
        if not doc: return None
        
        #  Calculate seats for single event
        count = db.event_registrations.count_documents({"event_id": doc['_id'], "status": {"$in": ["registered", "attended"]}})
        doc['registered_count'] = count
        if doc.get('capacity'):
            doc['available_seats'] = max(0, int(doc['capacity']) - count)
        else:
            doc['available_seats'] = 'Unlimited'

        return serialize_list([doc])[0]
    except Exception as e:
        log.error(f"Error in public get_event: {e}")
        return None