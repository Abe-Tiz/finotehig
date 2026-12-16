"""
Notification inbox — SRS FR-134, FR-135.
One document per delivery attempt per channel.
"""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

# CHANNELS = ("in_app", "email", "sms", "push")
# STATUSES = ("queued", "sent", "failed", "read")


CHANNELS = ("in_app", "email", "sms", "telegram")
STATUSES = ("queued", "sent", "failed", "read")

def notifications_col():
    return get_collection(Collections.NOTIFICATIONS)

def create_notification(*, recipient_id, template_code, title, body, channel, payload=None):
    doc = {
        "_id": new_object_id(),
        "recipient_id": ObjectId(str(recipient_id)),
        "channel": channel,
        "template_code": template_code,
        "title": title,
        "body": body,
        "payload": payload or {},
        "status": "queued", # Will be updated to sent/read
        "sent_at": None,
        "read_at": None,
        "failure_reason": None,
        "created_at": utcnow(),
    }
    notifications_col().insert_one(doc)
    return doc


def find_notification(notification_id) -> dict | None:
    return notifications_col().find_one({"_id": ObjectId(str(notification_id))})


def list_for_user(
    *,
    user_id,
    status: str | None = None,
    channel: str | None = None,
    unread_only: bool = False,
    limit: int = 50,
) -> list[dict]:
    q: dict = {"recipient_id": ObjectId(str(user_id))}
    if status:
        q["status"] = status
    if channel:
        q["channel"] = channel
    if unread_only:
        q["read_at"] = None
    return list(notifications_col().find(q).sort("created_at", -1).limit(limit))


def count_unread(user_id) -> int:
    return notifications_col().count_documents(
        {"recipient_id": ObjectId(str(user_id)), "read_at": None}
    )


def mark_read(notification_id, user_id) -> bool:
    res = notifications_col().update_one(
        {
            "_id": ObjectId(str(notification_id)),
            "recipient_id": ObjectId(str(user_id)),
            "read_at": None,
        },
        {"$set": {"read_at": utcnow(), "status": "read"}},
    )
    return res.modified_count > 0


def mark_all_read(user_id) -> int:
    res = notifications_col().update_many(
        {"recipient_id": ObjectId(str(user_id)), "read_at": None},
        {"$set": {"read_at": utcnow(), "status": "read"}},
    )
    return res.modified_count


def mark_sent(notification_id) -> None:
    notifications_col().update_one(
        {"_id": ObjectId(str(notification_id))},
        {"$set": {"status": "sent", "sent_at": utcnow()}},
    )


def mark_failed(notification_id, reason: str) -> None:
    notifications_col().update_one(
        {"_id": ObjectId(str(notification_id))},
        {"$set": {"status": "failed", "failure_reason": reason}},
    )


def pick_queued(channel: str, batch: int = 100) -> list[dict]:
    """Used by the Celery dispatcher."""
    return list(
        notifications_col()
        .find({"channel": channel, "status": "queued"})
        .sort("created_at", 1)
        .limit(batch)
    )