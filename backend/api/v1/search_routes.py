"""Search routes — SRS §3.11 (FR-105 → FR-111)."""

from flask import Blueprint, g, request

from bson import ObjectId

from core.exceptions import ValidationError
from core.permissions import require_authentication
from core.response import success
from schemas.search_schema import NearMeSchema
from services import search_service
from models.customer_profile import add_favorite, list_favorites, remove_favorite
from core.audit import write_audit

bp = Blueprint("search", __name__)


@bp.get("/lawyers")
@require_authentication
def search_lawyers():
    return success(search_service.search_lawyers(
        query=request.args.get("q"),
        city=request.args.get("city"),
        region=request.args.get("region"),
        specialties=request.args.getlist("specialty") or None,
        languages=request.args.getlist("language") or None,
        service_modes=request.args.getlist("mode") or None,
        min_rating=float(request.args["min_rating"]) if request.args.get("min_rating") else None,
        loyalty_tier=request.args.get("loyalty_tier"),
        price_min=int(request.args["price_min"]) if request.args.get("price_min") else None,
        price_max=int(request.args["price_max"]) if request.args.get("price_max") else None,
        limit=int(request.args.get("limit", 50)),
        actor_id=g.current_user["id"],
        text_search=request.args.get("text", "").lower() == "true",
        available_only=request.args.get("available", "").lower() == "true",
    ))


@bp.post("/lawyers/near-me")
@require_authentication
def near_me():
    data = NearMeSchema().load(request.get_json(silent=True) or {})
    return success(search_service.search_near_me(
        latitude=data["latitude"],
        longitude=data["longitude"],
        radius_km=data.get("radius_km"),
        specialties=data.get("specialties") or None,
        languages=data.get("languages") or None,
        service_modes=data.get("service_modes") or None,
        min_rating=data.get("min_rating"),
        actor_id=g.current_user["id"],
    ))


@bp.get("/lawyers/map")
@require_authentication
def map_view():
    try:
        south = float(request.args["south"])
        west = float(request.args["west"])
        north = float(request.args["north"])
        east = float(request.args["east"])
    except (KeyError, ValueError):
        raise ValidationError("south, west, north, east are required (floats).")
    return success(search_service.map_view(south=south, west=west, north=north, east=east))


# ---------- Favorites — FR-111 ----------
@bp.post("/favorites/<lawyer_id>")
@require_authentication
def add_fav(lawyer_id):
    add_favorite(g.current_user["id"], lawyer_id)
    write_audit(
        module="search",
        action="favorite_added",
        entity_type="user",
        entity_id=ObjectId(g.current_user["id"]),
        after_state={"lawyer_id": lawyer_id},
        actor_id=ObjectId(g.current_user["id"]),
    )
    return success(message="Added to favorites.")


@bp.delete("/favorites/<lawyer_id>")
@require_authentication
def remove_fav(lawyer_id):
    remove_favorite(g.current_user["id"], lawyer_id)
    write_audit(
        module="search",
        action="favorite_removed",
        entity_type="user",
        entity_id=ObjectId(g.current_user["id"]),
        before_state={"lawyer_id": lawyer_id},
        actor_id=ObjectId(g.current_user["id"]),
    )
    return success(message="Removed from favorites.")



@bp.get("/favorites")
@require_authentication
def list_favs():
    favs = list_favorites(g.current_user["id"])
    for f in favs:
        f["_id"] = str(f["_id"])
        f["user_id"] = str(f["user_id"])
    return success(favs)
