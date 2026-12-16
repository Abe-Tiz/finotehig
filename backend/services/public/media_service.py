"""
Public media + podcasts — read-only. Only published. Never raises.
"""

from core.database import get_db
from core.public_helpers import serialize, serialize_list, to_object_id
from bson import ObjectId
from bson.errors import InvalidId

PUBLIC_MEDIA_PROJECTION = {
    '_id': 1,
    'content_type': 1,
    'title': 1,
    'description': 1,
    'url': 1,
    'thumbnail_url': 1,
    'tags': 1,
    'category_id': 1,
    'status': 1,
    'view_count': 1,
    'created_at': 1,
}

PUBLIC_PODCAST_PROJECTION = {
    '_id': 1,
    'title': 1,
    'description': 1,
    'language': 1,
    'category_id': 1,
    'cover_image_url': 1,
    'status': 1,
    'created_at': 1,
}

PUBLIC_PODCAST_EPISODE_PROJECTION = {
    '_id': 1,
    'title': 1,
    'description': 1,
    'audio_url': 1,
    'duration_seconds': 1,
    'order_index': 1,
    'created_at': 1,
}

PUBLIC_CATEGORY_PROJECTION = {
    '_id': 1,
    'name': 1,
    'name_am': 1,
    'description': 1,
    'parent_id': 1,
    'source': 1,
}

def list_categories():
    try:
        db = get_db()
        cursor = db.media_categories.find({}, PUBLIC_CATEGORY_PROJECTION).limit(200)
        return serialize_list(list(cursor))
    except Exception:
        return []

def list_podcasts(limit=100, publisher_id=None):
    try:
        db = get_db()
        q = {'status': 'published'}
        if publisher_id:
            q['publisher_id'] = to_object_id(publisher_id)

        cursor = (
            db.podcasts
              .find(q, PUBLIC_PODCAST_PROJECTION)
              .sort('created_at', -1)
              .limit(int(limit or 100))
        )
        return serialize_list(list(cursor))
    except Exception:
        return []


def list_media(content_type=None, tag=None, limit=100, publisher_id=None):
    try:
        db = get_db()
        
        #  1: Check total documents in the collection (ignoring status)
        total_docs = db.media_content.count_documents({})
        # print(f"\n [BACKEND DEBUG] Total documents in 'media_content' collection: {total_docs}")
        
        if total_docs == 0:
            print(" [BACKEND DEBUG] The 'media_content' collection is completely EMPTY. Check if your data is in the 'media' collection instead.")
            return []

        # 2: Fetch one document to see what the status looks like
        # sample = db.media_content.find_one({})
        # if sample:
            # print(f"[BACKEND DEBUG] Sample Document Status: '{sample.get('status')}' (Type: {type(sample.get('status'))})")
            # print(f" [BACKEND DEBUG] Sample Document Title: '{sample.get('title')}'")

        q = {'status': 'published'}
        if content_type: q['content_type'] = content_type
        if tag:          q['tags'] = tag
        if publisher_id: q['publisher_id'] = to_object_id(publisher_id)

        # print(f" [BACKEND DEBUG] Public Media Query: {q}")

        # Use case-insensitive regex just in case the DB has "Published" with a capital P
        q['status'] = {'$regex': '^published$', '$options': 'i'}

        cursor = db.media_content.find(q, PUBLIC_MEDIA_PROJECTION).sort('created_at', -1).limit(int(limit or 100))
        docs = list(cursor)
        
        # print(f" [BACKEND DEBUG] Found {len(docs)} items matching the query.")
        
        if not docs and total_docs > 0:
            print(" [BACKEND DEBUG] Documents exist, but none matched the status 'published'. Try publishing them in the Creator Studio again.")

        return serialize_list(docs)
    except Exception as e:
        print(f" [BACKEND DEBUG] Error in list_media: {e}")
        return []

    
def get_podcast(podcast_id):
    try:
        db = get_db()
        
        print(f"\n [BACKEND DEBUG] Fetching Public Podcast ID: {podcast_id} (Type: {type(podcast_id)})")
        
        try:
            oid = to_object_id(podcast_id)
            print(f" [BACKEND DEBUG] Converted to ObjectId: {oid}")
        except InvalidId:
            print(f" [BACKEND DEBUG] Invalid ObjectId format: {podcast_id}")
            return None

        pod = db.podcasts.find_one(
            {'_id': oid, 'status': 'published'},
            PUBLIC_PODCAST_PROJECTION,
        )
        if not pod:
            print(f" [BACKEND DEBUG] Podcast not found or not published for ID: {oid}")
            return None
            
        print(f" [BACKEND DEBUG] Podcast found: {pod.get('title')}")

        # Try with ObjectId
        episodes_cursor = db.podcast_episodes.find({'podcast_id': oid}, PUBLIC_PODCAST_EPISODE_PROJECTION).sort('order_index', 1)
        episodes = list(episodes_cursor)
        
        # Fallback to String ID
        if not episodes:
            print(f" [BACKEND DEBUG] No episodes found with ObjectId. Trying String ID...")
            episodes_cursor_str = db.podcast_episodes.find({'podcast_id': str(podcast_id)}, PUBLIC_PODCAST_EPISODE_PROJECTION).sort('order_index', 1)
            episodes = list(episodes_cursor_str)

        print(f" [BACKEND DEBUG] Found {len(episodes)} episodes for this podcast.")

        out = serialize(pod)
        out['episodes'] = serialize_list(episodes)
        
        print(f" [BACKEND DEBUG] Returning payload with keys: {list(out.keys())}")
        
        return out
    except Exception as e:
        print(f" [BACKEND DEBUG] Exception fetching public podcast: {e}")
        return None

def get_media(media_id):
    try:
        db = get_db()
        oid = to_object_id(media_id)

        #  Changed from db.media to db.media_content
        doc = db.media_content.find_one(
            {'_id': oid, 'status': 'published'},
            PUBLIC_MEDIA_PROJECTION,
        )
        if not doc:
            print(f" [BACKEND DEBUG] Media not found for ID: {oid}")
            return None

        # Best-effort view increment
        try:
            db.media_content.update_one({'_id': oid}, {'$inc': {'view_count': 1}})
        except Exception:
            pass

        print(f" [BACKEND DEBUG] Fetching Media details for: {doc.get('title')}")
        return serialize(doc)
    except Exception as e:
        print(f" [BACKEND DEBUG] Exception in get_media: {e}")
        return None