"""Podcast + episode — SRS FR-140, FR-141."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

STATUSES = ("draft", "published", "archived")


def podcasts_col():
    return get_collection(Collections.PODCASTS)


def episodes_col():
    return get_collection(Collections.PODCAST_EPISODES)


def create_podcast(
    *, title: str, publisher_id, language: str,
    description: str | None = None,
    category_id=None, cover_image_url: str | None = None,
) -> dict:
    doc = {
        "_id": new_object_id(),
        "title": title.strip(),
        "description": description,
        "publisher_id": ObjectId(str(publisher_id)),
        "category_id": ObjectId(str(category_id)) if category_id else None,
        "cover_image_url": cover_image_url,
        "language": language,
        "status": "draft",
        "created_at": utcnow(),
    }
    podcasts_col().insert_one(doc)
    return doc


def find_podcast(pid) -> dict | None:
    return podcasts_col().find_one({"_id": ObjectId(str(pid))})


def list_podcasts(
    *, status: str | None = None, category_id=None, language=None,
    publisher_id=None, limit: int = 100,
) -> list[dict]:
    q: dict = {}
    if status:
        q["status"] = status
    if category_id:
        q["category_id"] = ObjectId(str(category_id))
    if language:
        q["language"] = language
    if publisher_id:
        q["publisher_id"] = ObjectId(str(publisher_id))
    return list(podcasts_col().find(q).sort("created_at", -1).limit(limit))


def set_podcast_status(pid, status: str) -> dict | None:
    if status not in STATUSES:
        raise ValueError("Invalid status.")
    podcasts_col().update_one({"_id": ObjectId(str(pid))}, {"$set": {"status": status}})
    return find_podcast(pid)


def create_episode(
    *, podcast_id, episode_number: int, title: str, audio_url: str,
    description: str | None = None, duration_seconds: int | None = None,
) -> dict:
    doc = {
        "_id": new_object_id(),
        "podcast_id": ObjectId(str(podcast_id)),
        "episode_number": episode_number,
        "title": title.strip(),
        "description": description,
        "audio_url": audio_url,
        "duration_seconds": duration_seconds,
        "published_at": utcnow(),
        "created_at": utcnow(),
    }
    episodes_col().insert_one(doc)
    return doc


def list_episodes(podcast_id) -> list[dict]:
    return list(episodes_col().find({"podcast_id": ObjectId(str(podcast_id))})
                .sort("episode_number", 1))


def find_episode(eid) -> dict | None:
    return episodes_col().find_one({"_id": ObjectId(str(eid))})




def update_podcast(pid, updates: dict) -> dict | None:
    """
    Partially update a podcast's mutable fields.
    Returns the updated document, or None if not found.
    """
    if not updates:
        return find_podcast(pid)

    # Never let callers overwrite these via a PATCH
    protected = {"_id", "publisher_id", "created_at", "status"}
    safe = {k: v for k, v in updates.items() if k not in protected}
    if not safe:
        return find_podcast(pid)

    safe["updated_at"] = utcnow()
    podcasts_col().update_one(
        {"_id": ObjectId(str(pid))},
        {"$set": safe},
    )
    return find_podcast(pid)


