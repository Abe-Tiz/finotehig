"""Media routes — SRS FR-140 → FR-142."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.media_schema import (
    BookmarkSchema, EpisodeCreateSchema, MediaCreateSchema,CategoryUpdateSchema,
    PlaylistAddSchema, PlaylistCreateSchema, PodcastCreateSchema,CategoryCreateSchema,
)
from services import media_service

bp = Blueprint("media", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


# ---------- Category CRUD (admin) ----------
@bp.post("/categories")
@require_permission("media.category.create")
def create_category_route():
    data = CategoryCreateSchema().load(_json())
    idempotent = request.args.get("idempotent", "").lower() == "true"
    cat = media_service.create_custom_category(
        actor_id=g.current_user["id"], data=data, idempotent=idempotent,
    )
    cat["_id"] = str(cat["_id"])
    if cat.get("parent_id"):
        cat["parent_id"] = str(cat["parent_id"])
    return created(cat, message="Category created.")


@bp.patch("/categories/<category_id>")
@require_permission("media.category.update")
def update_category_route(category_id):
    data = CategoryUpdateSchema().load(_json(), partial=True)
    cat = media_service.update_custom_category(
        category_id=category_id, updates=data, actor_id=g.current_user["id"],
    )
    cat["_id"] = str(cat["_id"])
    if cat.get("parent_id"):
        cat["parent_id"] = str(cat["parent_id"])
    return success(cat, message="Category updated.")


@bp.delete("/categories/<category_id>")
@require_permission("media.category.delete")
def delete_category_route(category_id):
    media_service.delete_custom_category(
        category_id=category_id, actor_id=g.current_user["id"],
    )
    return success(message="Category deleted.")


@bp.get("/categories/all")
@require_authentication
def list_all_categories():
    """List including inactive (admin view)."""
    items = media_service.get_categories()
    return success(items)


# ---------- Podcasts ----------
@bp.get("/podcasts")
@require_authentication
def list_podcasts():
    return success(media_service.browse_podcasts(
        language=request.args.get("language"),
        category_id=request.args.get("category_id"),
        search=request.args.get("search"),
        user_id=g.current_user["id"],  
        roles=_roles()                  
    ))


@bp.post("/podcasts")
@require_permission("media.create")
def create_podcast():
    data = PodcastCreateSchema().load(_json())
    return created(media_service.create_new_podcast(
        publisher_id=g.current_user["id"], data=data,
    ))


@bp.get("/podcasts/<podcast_id>")
@require_authentication
def get_podcast(podcast_id):
    return success(media_service.podcast_detail(podcast_id=podcast_id))


@bp.post("/podcasts/<podcast_id>/publish")
@require_permission("media.update")
def publish_podcast(podcast_id):
    return success(media_service.publish_podcast(
        podcast_id=podcast_id, actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.post("/podcasts/<podcast_id>/episodes")
@require_permission("media.create")
def add_episode(podcast_id):
    data = EpisodeCreateSchema().load(_json())
    return created(media_service.add_episode(
        podcast_id=podcast_id, data=data,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


# ---------- Media content ----------
@bp.get("")
@require_authentication
def list_media():
    return success(media_service.browse_media(
        content_type=request.args.get("content_type"),
        category_id=request.args.get("category_id"),
        tags=request.args.getlist("tag") or None,
        search=request.args.get("search"),
        user_id=g.current_user["id"],  
        roles=_roles()                 
    ))


@bp.post("")
@require_permission("media.create")
def create_media():
    data = MediaCreateSchema().load(_json())
    return created(media_service.create_new_media(
        publisher_id=g.current_user["id"], data=data,
    ))


# ---------- Categories ----------
@bp.get("/categories")
@require_authentication
def categories():
    return success(media_service.get_categories())




@bp.get("/<media_id>")
@require_authentication
def get_media(media_id):
    return success(media_service.get_media(media_id=media_id))



@bp.patch("/<media_id>")
@require_permission("media.update")
def update_media(media_id):
    data = MediaCreateSchema().load(_json(), partial=True)
    return success(media_service.update_media_service(
        media_id=media_id, 
        updates=data, 
        actor_id=g.current_user["id"], 
        roles=_roles()
    ), message="Media updated.")



@bp.post("/<media_id>/publish")
@require_permission("media.update")
def publish_media(media_id):
    return success(media_service.publish_media(
        media_id=media_id, actor_id=g.current_user["id"], roles=_roles(),
    ))


# ---------- Bookmarks ----------
@bp.post("/bookmarks")
@require_permission("media.bookmark")
def bookmark():
    data = BookmarkSchema().load(_json())
    return created(media_service.bookmark(
        user_id=g.current_user["id"],
        media_type=data["media_type"],
        media_id=data["media_id"],
    ))


@bp.delete("/bookmarks")
@require_permission("media.bookmark")
def unbookmark():
    data = BookmarkSchema().load(_json())
    media_service.unbookmark(
        user_id=g.current_user["id"],
        media_type=data["media_type"],
        media_id=data["media_id"],
    )
    return success(message="Removed.")


@bp.get("/bookmarks/me")
@require_authentication
def my_bookmarks():
    return success(media_service.my_bookmarks(user_id=g.current_user["id"]))


# ---------- Playlists ----------
@bp.post("/playlists")
@require_authentication
def create_playlist():
    data = PlaylistCreateSchema().load(_json())
    return created(media_service.create_new_playlist(
        user_id=g.current_user["id"], name=data["name"], items=data.get("items"),
    ))


@bp.get("/playlists/me")
@require_authentication
def my_playlists():
    return success(media_service.my_playlists(user_id=g.current_user["id"]))


@bp.post("/playlists/<playlist_id>/items")
@require_authentication
def add_playlist_item(playlist_id):
    data = PlaylistAddSchema().load(_json())
    return success(media_service.add_item_to_playlist(
        playlist_id=playlist_id,
        media_type=data["media_type"],
        media_id=data["media_id"],
        order=data.get("order", 0),
    ))




# @bp.post("/categories")
# @require_permission("media.create")
# def create_category():
#     from schemas.media_schema import CategoryCreateSchema
#     data = CategoryCreateSchema().load(_json())
#     return created(
#         media_service.create_category(
#             name=data["name"],
#             name_am=data.get("name_am"),
#             description=data.get("description"),
#             actor_id=g.current_user["id"],
#         ),
#         message="Category created.",
#     )


# ---------- Podcasts ----------
@bp.patch("/podcasts/<podcast_id>")
@require_permission("media.update")
def update_podcast_route(podcast_id):
    data = PodcastCreateSchema().load(_json(), partial=True)
    return success(
        media_service.update_podcast(
            podcast_id=podcast_id,
            updates=data,
            actor_id=g.current_user["id"],
            roles=_roles(),
        ),
        message="Podcast updated.",
    )