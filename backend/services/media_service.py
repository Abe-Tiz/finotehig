"""Media service — SRS FR-140 → FR-142."""

from bson import ObjectId

from core.audit import write_audit
from core.collections import Collections
from core.database import get_collection
from core.exceptions import (
    ConflictError,
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from core.logger import get_logger
from models.base import new_object_id, utcnow
from models.media_bookmark import add_bookmark, list_bookmarks, remove_bookmark
from models.media_category import list_categories
from models.media_content import (
    create_media,
    find_media,
    increment_view,
    list_media,
    set_media_status,
)
from models.media_playlist import add_to_playlist, create_playlist, list_playlists
from models.podcast import (
    create_episode,
    create_podcast,
    find_podcast,
    list_episodes,
    list_podcasts,
    set_podcast_status,
)

log = get_logger(__name__)


# ==================================================================
# Helpers
# ==================================================================
def _categories_col():
    return get_collection(Collections.MEDIA_CATEGORIES)


def _slugify(text: str) -> str:
    try:
        from python_slugify import slugify
        return slugify(text)
    except ImportError:
        import re
        s = (text or "").lower().strip()
        s = re.sub(r"[^a-z0-9\s-]", "", s)
        s = re.sub(r"[\s_-]+", "-", s)
        return s.strip("-")


def _serialize_category(cat: dict) -> dict:
    cat["_id"] = str(cat["_id"])
    if cat.get("parent_id"):
        cat["parent_id"] = str(cat["parent_id"])
    return cat


# ==================================================================
# Categories
# ==================================================================
def get_categories() -> list[dict]:
    items = list_categories()
    return [_serialize_category(dict(it)) for it in items]


def get_category(category_id: str) -> dict:
    c = _categories_col().find_one({"_id": ObjectId(str(category_id))})
    if not c:
        raise NotFoundError("Category not found.")
    return _serialize_category(c)


def create_custom_category(
    *,
    data: dict,
    actor_id: str | None = None,
    idempotent: bool = False,
) -> dict:
    """
    Create a media category from a validated `data` dict.

    Fields read from `data`:
        name         (required)
        name_am      (optional)
        description  (optional)
        parent_id    (optional ObjectId hex)

    If `idempotent=True` and the slug already exists, returns the existing
    category instead of raising ConflictError.
    """
    name = (data.get("name") or "").strip()
    if not name:
        raise ValidationError("name is required.")

    slug = _slugify(name)
    if not slug:
        raise ValidationError("name does not produce a valid slug.")

    existing = _categories_col().find_one({"slug": slug})
    if existing:
        if idempotent:
            log.info("Category '%s' already exists — returning existing.", slug)
            return _serialize_category(existing)
        raise ConflictError(f"Category '{slug}' already exists.")

    name_am = data.get("name_am")
    description = data.get("description")
    parent_id = data.get("parent_id")

    parent_oid = None
    if parent_id:
        try:
            parent_oid = ObjectId(str(parent_id))
        except Exception:
            raise ValidationError("parent_id is not a valid ObjectId.")
        if not _categories_col().find_one({"_id": parent_oid}):
            raise NotFoundError("Parent category not found.")

    doc = {
        "_id": new_object_id(),
        "name": name,
        "name_am": (name_am or "").strip() or None,
        "description": (description or "").strip() or None,
        "parent_id": parent_oid,
        "slug": slug,
        "is_active": True,
        "created_at": utcnow(),
        "updated_at": None,
        "deleted_at": None,
    }
    _categories_col().insert_one(doc)

    write_audit(
        module="media",
        action="category_created",
        entity_type="media_category",
        entity_id=doc["_id"],
        after_state={
            "name": name,
            "name_am": name_am,
            "slug": slug,
            "parent_id": str(parent_oid) if parent_oid else None,
        },
        actor_id=ObjectId(actor_id) if actor_id else None,
    )

    log.info("Media category created: %s (slug=%s)", name, slug)
    return _serialize_category(doc)


# Backward-compatible alias
create_category = create_custom_category


# ==================================================================
# Podcasts
# ==================================================================
def create_new_podcast(*, publisher_id: str, data: dict) -> dict:
    p = create_podcast(
        title=data["title"],
        publisher_id=publisher_id,
        language=data.get("language", "en"),
        description=data.get("description"),
        category_id=data.get("category_id"),
        cover_image_url=data.get("cover_image_url"),
    )
    write_audit(
        module="media",
        action="podcast_created",
        entity_type="podcast",
        entity_id=p["_id"],
        actor_id=ObjectId(publisher_id),
    )
    return p


def publish_podcast(*, podcast_id: str, actor_id: str, roles: list[str]) -> dict:
    p = find_podcast(podcast_id)
    if not p:
        raise NotFoundError("Podcast not found.")
    if "admin" not in roles and str(p["publisher_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    return set_podcast_status(podcast_id, "published")



def browse_podcasts(
    *,
    language: str | None = None,
    category_id: str | None = None,
    search: str | None = None, 
    user_id: str | None = None,
    roles: list[str] | None = None,
) -> list[dict]:
    query = {}
    if language: query["language"] = language
    if category_id: query["category_id"] = ObjectId(category_id)
    
    #  Apply search filter
    if search:
        query["title"] = {"$regex": search, "$options": "i"}

    #  Strictly filter by user_id for Lawyers
    if roles and "lawyer" in roles and user_id:
        # Lawyers ONLY see their own podcasts (Creator Studio)
        query["publisher_id"] = ObjectId(user_id)
    else:
        # Customers only see published podcasts
        query["status"] = "published"

    items = list(get_collection(Collections.PODCASTS).find(query).sort("created_at", -1))
    for it in items:
        it["_id"] = str(it["_id"])
        if it.get("publisher_id"): it["publisher_id"] = str(it["publisher_id"])
        if it.get("category_id"): it["category_id"] = str(it["category_id"])
    return items


def browse_media(
    *,
    content_type=None,
    category_id=None,
    tags=None,
    search=None,
    user_id: str | None = None,
    roles: list[str] | None = None,
) -> list[dict]:
    query = {}
    if content_type: query["content_type"] = content_type
    if category_id: query["category_id"] = ObjectId(category_id)
    if tags: query["tags"] = {"$in": tags}
    
    #  Strictly filter by user_id for Lawyers
    if roles and "lawyer" in roles and user_id:
        # Lawyers ONLY see their own media (Creator Studio)
        query["publisher_id"] = ObjectId(user_id)
    else:
        # Customers only see published media
        query["status"] = "published"

    # Keep search simple if using regex
    if search:
        query["title"] = {"$regex": search, "$options": "i"}

    items = list(get_collection(Collections.MEDIA_CONTENT).find(query).sort("created_at", -1))
    for it in items:
        it["_id"] = str(it["_id"])
        if it.get("publisher_id"): it["publisher_id"] = str(it["publisher_id"])
        if it.get("category_id"): it["category_id"] = str(it["category_id"])
    return items

    

def add_episode(*, podcast_id: str, data: dict, actor_id: str, roles: list[str]) -> dict:
    p = find_podcast(podcast_id)
    if not p:
        raise NotFoundError("Podcast not found.")
    if "admin" not in roles and str(p["publisher_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    existing = list_episodes(podcast_id)
    next_num = max([e["episode_number"] for e in existing], default=0) + 1
    return create_episode(
        podcast_id=podcast_id,
        episode_number=data.get("episode_number") or next_num,
        title=data["title"],
        audio_url=data["audio_url"],
        description=data.get("description"),
        duration_seconds=data.get("duration_seconds"),
    )


def podcast_detail(*, podcast_id: str) -> dict:
    p = find_podcast(podcast_id)
    if not p:
        raise NotFoundError("Podcast not found.")
    eps = list_episodes(podcast_id)
    p["_id"] = str(p["_id"])
    p["publisher_id"] = str(p["publisher_id"])
    for e in eps:
        e["_id"] = str(e["_id"])
        e["podcast_id"] = str(e["podcast_id"])
    return {"podcast": p, "episodes": eps}


# ==================================================================
# Media content
# ==================================================================
def create_new_media(*, publisher_id: str, data: dict) -> dict:
    m = create_media(
        publisher_id=publisher_id,
        content_type=data["content_type"],
        title=data["title"],
        url=data["url"],
        description=data.get("description"),
        thumbnail_url=data.get("thumbnail_url"),
        tags=data.get("tags") or [],
        category_id=data.get("category_id"),
    )
    write_audit(
        module="media",
        action="media_created",
        entity_type="media",
        entity_id=m["_id"],
        actor_id=ObjectId(publisher_id),
    )
    return m


def publish_media(*, media_id: str, actor_id: str, roles: list[str]) -> dict:
    m = find_media(media_id)
    if not m:
        raise NotFoundError("Media not found.")
    if "admin" not in roles and str(m["publisher_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")
    return set_media_status(media_id, "published")



def get_media(*, media_id: str) -> dict:
    m = find_media(media_id)
    if not m:
        raise NotFoundError("Media not found.")
    increment_view(media_id)
    m["_id"] = str(m["_id"])
    m["publisher_id"] = str(m["publisher_id"])
    return m


# ==================================================================
# Bookmarks
# ==================================================================
def bookmark(*, user_id: str, media_type: str, media_id: str) -> dict:
    return add_bookmark(user_id=user_id, media_type=media_type, media_id=media_id)


def unbookmark(*, user_id: str, media_type: str, media_id: str) -> None:
    remove_bookmark(user_id=user_id, media_type=media_type, media_id=media_id)


def my_bookmarks(*, user_id: str) -> list[dict]:
    items = list_bookmarks(user_id)
    media_col = get_collection(Collections.MEDIA_CONTENT)
    episode_col = get_collection(Collections.PODCAST_EPISODES)
    
    enriched_items = []
    for it in items:
        it["_id"] = str(it["_id"])
        it["user_id"] = str(it["user_id"])
        it["media_id"] = str(it["media_id"])
        
        # Check for 'media_content' to match the database schema
        if it.get("media_type") == "media_content":
            doc = media_col.find_one({"_id": ObjectId(it["media_id"])})
            if doc:
                it["title"] = doc.get("title", "Untitled Media")
                it["thumbnail_url"] = doc.get("thumbnail_url")
                it["content_type"] = doc.get("content_type", "video")
        
        elif it.get("media_type") == "podcast_episode":
            doc = episode_col.find_one({"_id": ObjectId(it["media_id"])})
            if doc:
                it["title"] = doc.get("title", "Untitled Episode")
                it["thumbnail_url"] = doc.get("cover_image_url")
                it["content_type"] = "podcast_episode"
                
        if it.get("title"):
            enriched_items.append(it)
            
    return enriched_items


# ==================================================================
# Playlists
# ==================================================================
def create_new_playlist(*, user_id: str, name: str, items=None) -> dict:
    p = create_playlist(user_id=user_id, name=name, items=items or [])
    p["_id"] = str(p["_id"])
    p["user_id"] = str(p["user_id"])
    return p


def my_playlists(*, user_id: str) -> list[dict]:
    items = list_playlists(user_id)
    for it in items:
        it["_id"] = str(it["_id"])
        it["user_id"] = str(it["user_id"])
    return items


def add_item_to_playlist(
    *,
    playlist_id: str,
    media_type: str,
    media_id: str,
    order: int = 0,
) -> dict:
    p = add_to_playlist(
        playlist_id=playlist_id,
        media_type=media_type,
        media_id=media_id,
        order=order,
    )
    if not p:
        raise NotFoundError("Playlist not found.")
    p["_id"] = str(p["_id"])
    p["user_id"] = str(p["user_id"])
    return p



def update_podcast(
    *, podcast_id: str, updates: dict, actor_id: str, roles: list[str]
) -> dict:
    p = find_podcast(podcast_id)
    if not p:
        raise NotFoundError("Podcast not found.")

    if "admin" not in roles and str(p["publisher_id"]) != str(actor_id):
        raise PermissionDeniedError("Access denied.")

    # Whitelist fields the PATCH endpoint may change
    allowed = {"title", "description", "language", "cover_image_url", "category_id"}
    filtered = {k: v for k, v in updates.items() if k in allowed}

    if not filtered:
        # Nothing to update — return current doc, still serialized
        updated = dict(p)
    else:
        from models.podcast import update_podcast as update_model
        updated = update_model(podcast_id, filtered)
        if not updated:
            raise NotFoundError("Podcast not found after update.")

        write_audit(
            module="media",
            action="podcast_updated",
            entity_type="podcast",
            entity_id=updated["_id"],
            before_state={k: str(p.get(k)) for k in filtered},
            after_state={k: str(v) for k, v in filtered.items()},
            actor_id=ObjectId(actor_id) if actor_id else None,
        )
        log.info("Podcast %s updated by %s", podcast_id, actor_id)

    # ---- Serialize ObjectIds so jsonify() doesn't blow up ----
    updated["_id"] = str(updated["_id"])
    if updated.get("publisher_id"):
        updated["publisher_id"] = str(updated["publisher_id"])
    if updated.get("category_id"):
        updated["category_id"] = str(updated["category_id"])

    return updated





def update_media_service(*, media_id: str, updates: dict, actor_id: str, roles: list[str]) -> dict:
    log.info(f"[update_media_service] Received updates for {media_id}: {updates}")
    
    m = find_media(media_id)
    if not m:
        log.error(f"[update_media_service] Media not found: {media_id}")
        raise NotFoundError("Media not found.")
        
    if "admin" not in roles and str(m["publisher_id"]) != str(actor_id):
        log.warning(f"[update_media_service] Permission denied. Actor: {actor_id}, Owner: {m['publisher_id']}")
        raise PermissionDeniedError("Access denied.")

    allowed = {"title", "description", "url", "thumbnail_url", "tags", "category_id", "content_type"}
    filtered = {k: v for k, v in updates.items() if k in allowed}
    log.info(f"[update_media_service] Filtered allowed updates: {filtered}")

    from models.media_content import update_media as update_model
    updated = update_model(media_id, filtered)
    
    if not updated:
        log.error(f"[update_media_service] update_model returned None for {media_id}")
        raise NotFoundError("Media not found after update.")

    log.info(f"[update_media_service] Successfully updated: {updated['_id']}")

    write_audit(
        module="media",
        action="media_updated",
        entity_type="media",
        entity_id=updated["_id"],
        after_state={k: str(v) for k, v in filtered.items()},
        actor_id=ObjectId(actor_id) if actor_id else None,
    )

    updated["_id"] = str(updated["_id"])
    if updated.get("publisher_id"):
        updated["publisher_id"] = str(updated["publisher_id"])
    if updated.get("category_id"):
        updated["category_id"] = str(updated["category_id"])

    return updated   