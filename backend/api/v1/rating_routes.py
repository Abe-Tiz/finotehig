"""Rating routes — SRS §3.12."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.rating_schema import (
    ModerateSchema, RatingCreateSchema, RatingUpdateSchema,
    ReplySchema, ReportSchema,
)
from services import rating_service

bp = Blueprint("ratings", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


@bp.post("")
@require_permission("rating.create")
def submit():
    data = RatingCreateSchema().load(_json())
    sub_scores = {
        k: data.get(k) for k in
        ("professionalism", "communication", "expertise", "punctuality", "value")
        if data.get(k) is not None
    }
    r = rating_service.submit_rating(
        rater_id=g.current_user["id"],
        interaction_type=data["interaction_type"],
        interaction_id=data["interaction_id"],
        overall_score=data["overall_score"],
        sub_scores=sub_scores,
        review_text=data.get("review_text"),
    )
    return created({"id": str(r["_id"])}, message="Rating submitted.")


@bp.get("/lawyer/<lawyer_id>")
# @require_authentication
def lawyer_ratings(lawyer_id):
    return success(rating_service.list_lawyer_ratings(lawyer_id=lawyer_id))


@bp.patch("/<rating_id>")
@require_permission("rating.update")
def edit(rating_id):
    data = RatingUpdateSchema().load(_json(), partial=True)
    return success(rating_service.edit_rating(
        rating_id=rating_id, rater_id=g.current_user["id"], updates=data,
    ))


@bp.post("/<rating_id>/reply")
@require_permission("rating.reply")
def reply(rating_id):
    data = ReplySchema().load(_json())
    return created(rating_service.reply_to_rating(
        rating_id=rating_id,
        lawyer_id=g.current_user["id"],
        response_text=data["response_text"],
    ))


@bp.post("/<rating_id>/report")
@require_permission("rating.report")
def report(rating_id):
    data = ReportSchema().load(_json())
    return created(rating_service.report_rating(
        rating_id=rating_id,
        reporter_id=g.current_user["id"],
        reason=data["reason"],
    ))


# ---------- Admin / Support ----------
@bp.post("/<rating_id>/moderate")
@require_permission("rating.moderate")
def moderate(rating_id):
    data = ModerateSchema().load(_json())
    return success(rating_service.moderate(
        rating_id=rating_id,
        status=data["status"],
        actor_id=g.current_user["id"],
        reason=data.get("reason"),
    ))


@bp.get("/reports")
@require_permission("rating.moderate")
def list_reports():
    return success(rating_service.list_reports_for_admin(
        status=request.args.get("status"),
    ))