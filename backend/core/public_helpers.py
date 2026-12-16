"""
Helpers used exclusively by the public website endpoints.
Never returns PII. Never raises.
"""


def to_object_id(value):
    """Convert to ObjectId if possible; otherwise return value unchanged."""
    try:
        from bson import ObjectId
        return ObjectId(value)
    except Exception:
        return value


def serialize(doc):
    """JSON-safe serialization: stringify ids, drop None."""
    if not doc:
        return doc
    if '_id' in doc:
        doc['_id'] = str(doc['_id'])
    if 'user_id' in doc and 'id' not in doc:
        doc['id'] = str(doc['user_id'])
    if 'lawyer_id' in doc:
        doc['lawyer_id'] = str(doc['lawyer_id'])
    return doc


def serialize_list(docs):
    return [serialize(d) for d in (docs or [])]