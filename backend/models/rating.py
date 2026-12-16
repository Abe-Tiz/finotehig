"""Rating model — SRS FR-115 → FR-130."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

INTERACTION_TYPES = ("consultation", "appointment", "case","service")
SUB_SCORES = ("professionalism", "communication", "expertise", "punctuality", "value")


def ratings_col():
    return get_collection(Collections.RATINGS)


def create_rating(
    *,
    rater_id,
    ratee_id,
    interaction_type: str,
    interaction_id,
    overall_score: int,
    sub_scores: dict | None = None,
    review_text: str | None = None,
    edit_window_days: int = 14,
) -> dict:
    from datetime import timedelta

    if interaction_type not in INTERACTION_TYPES:
        raise ValueError("Invalid interaction_type.")
    if not (1 <= overall_score <= 5):
        raise ValueError("overall_score must be 1–5.")
    sub_scores = sub_scores or {}

    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "rater_id": ObjectId(str(rater_id)),
        "ratee_id": ObjectId(str(ratee_id)),
        "interaction_type": interaction_type,
        "interaction_id": ObjectId(str(interaction_id)),
        "overall_score": overall_score,
        "professionalism_score": sub_scores.get("professionalism"),
        "communication_score": sub_scores.get("communication"),
        "expertise_score": sub_scores.get("expertise"),
        "punctuality_score": sub_scores.get("punctuality"),
        "value_score": sub_scores.get("value"),
        "review_text": review_text,
        "is_verified": True,
        "status": "published",
        "edit_window_expires_at": now + timedelta(days=edit_window_days),
        "created_at": now,
        "updated_at": now,
    }
    ratings_col().insert_one(doc)
    return doc


def find_rating(rating_id) -> dict | None:
    return ratings_col().find_one({"_id": ObjectId(str(rating_id))})


def find_by_interaction(*, rater_id, interaction_type, interaction_id) -> dict | None:
    return ratings_col().find_one({
        "rater_id": ObjectId(str(rater_id)),
        "interaction_type": interaction_type,
        "interaction_id": ObjectId(str(interaction_id)),
    })


def list_for_ratee(ratee_id, status: str = "published", limit: int = 100) -> list[dict]:
    q = {"ratee_id": ObjectId(str(ratee_id))}
    if status:
        q["status"] = status
    return list(ratings_col().find(q).sort("created_at", -1).limit(limit))


def update_rating(rating_id, updates: dict) -> dict | None:
    updates = dict(updates)
    updates.pop("_id", None)
    updates["updated_at"] = utcnow()
    ratings_col().update_one({"_id": ObjectId(str(rating_id))}, {"$set": updates})
    return find_rating(rating_id)


def moderate_rating(rating_id, status: str) -> dict | None:
    if status not in ("published", "hidden", "removed"):
        raise ValueError("Invalid status.")
    ratings_col().update_one(
        {"_id": ObjectId(str(rating_id))},
        {"$set": {"status": status, "updated_at": utcnow()}},
    )
    return find_rating(rating_id)


def aggregate_for_ratee(ratee_id) -> dict:
    pipeline = [
        {"$match": {"ratee_id": ObjectId(str(ratee_id)), "status": "published"}},
        {"$group": {
            "_id": None,
            "avg_overall": {"$avg": "$overall_score"},
            "avg_professionalism": {"$avg": "$professionalism_score"},
            "avg_communication": {"$avg": "$communication_score"},
            "avg_expertise": {"$avg": "$expertise_score"},
            "avg_punctuality": {"$avg": "$punctuality_score"},
            "avg_value": {"$avg": "$value_score"},
            "count": {"$sum": 1},
            "distribution_1": {"$sum": {"$cond": [{"$eq": ["$overall_score", 1]}, 1, 0]}},
            "distribution_2": {"$sum": {"$cond": [{"$eq": ["$overall_score", 2]}, 1, 0]}},
            "distribution_3": {"$sum": {"$cond": [{"$eq": ["$overall_score", 3]}, 1, 0]}},
            "distribution_4": {"$sum": {"$cond": [{"$eq": ["$overall_score", 4]}, 1, 0]}},
            "distribution_5": {"$sum": {"$cond": [{"$eq": ["$overall_score", 5]}, 1, 0]}},
        }},
    ]
    result = list(ratings_col().aggregate(pipeline))
    if not result:
        return {"count": 0, "avg_overall": 0.0, "distribution": {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}}
    r = result[0]
    return {
        "count": r["count"],
        "avg_overall": round(r["avg_overall"] or 0, 2),
        "avg_professionalism": round(r.get("avg_professionalism") or 0, 2),
        "avg_communication": round(r.get("avg_communication") or 0, 2),
        "avg_expertise": round(r.get("avg_expertise") or 0, 2),
        "avg_punctuality": round(r.get("avg_punctuality") or 0, 2),
        "avg_value": round(r.get("avg_value") or 0, 2),
        "distribution": {
            1: r["distribution_1"], 2: r["distribution_2"], 3: r["distribution_3"],
            4: r["distribution_4"], 5: r["distribution_5"],
        },
    }