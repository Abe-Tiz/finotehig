"""AI case summaries (FR-157) — transcript + timeline → structured events."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def summaries_col():
    return get_collection(Collections.AI_CASE_SUMMARIES)

def list_summaries_for_owner(
    *,
    actor_id,
    roles: list[str],
    limit: int = 50,
    status: str = "all",
    query: str = "",
) -> list[dict]:
    """List case summaries visible to `actor_id`, enriched with case metadata."""
    cases_col = get_collection(Collections.CASES)
    summaries = get_collection(Collections.AI_CASE_SUMMARIES)

    # Accessible cases
    if "admin" in roles:
        case_filter: dict = {"deleted_at": None}
    else:
        case_filter = {
            "deleted_at": None,
            "$or": [
                {"lawyer_id": ObjectId(str(actor_id))},
                {"customer_id": ObjectId(str(actor_id))},
            ],
        }

    if query:
        case_filter["$and"] = case_filter.get("$and", [])
        case_filter["$and"].append({
            "$or": [
                {"title": {"$regex": query, "$options": "i"}},
                {"case_number": {"$regex": query, "$options": "i"}},
            ]
        })

    accessible = list(cases_col.find(case_filter, {"_id": 1}))
    case_ids = [c["_id"] for c in accessible]
    if not case_ids:
        return []

    q: dict = {"case_id": {"$in": case_ids}}

    if status == "verified":
        q["human_verified"] = True
    elif status == "pending":
        q["human_verified"] = {"$ne": True}

    rows = list(summaries.find(q).sort("created_at", -1).limit(limit))

    case_map = {
        c["_id"]: c
        for c in cases_col.find(
            {"_id": {"$in": [r["case_id"] for r in rows]}},
            {"_id": 1, "case_number": 1, "title": 1, "status": 1},
        )
    }

    out = []
    for r in rows:
        r = {**r}
        r["_id"] = str(r["_id"])
        r["case_id"] = str(r["case_id"])
        if r.get("verified_by"):
            r["verified_by"] = str(r["verified_by"])

        case = case_map.get(ObjectId(r["case_id"]))
        r["case"] = (
            {
                "id": str(case["_id"]),
                "case_number": case.get("case_number"),
                "title": case.get("title"),
                "status": case.get("status"),
            }
            if case
            else None
        )
        out.append(r)
    return out


def upsert_summary(
    *,
    case_id,
    summary: str,
    timeline_events: list[dict],
    model_version: str,
) -> dict:
    summaries_col().update_one(
        {"case_id": ObjectId(str(case_id))},
        {
            "$set": {
                "summary": summary,
                "timeline_events": timeline_events,
                "model_version": model_version,
                "updated_at": utcnow(),
            },
            "$setOnInsert": {
                "_id": new_object_id(),
                "case_id": ObjectId(str(case_id)),
                "human_verified": False,
                "verified_by": None,
                "created_at": utcnow(),
            },
        },
        upsert=True,
    )
    return summaries_col().find_one({"case_id": ObjectId(str(case_id))})


from core.objectid import to_object_id

def find_summary(case_id):
    return summaries_col().find_one({"case_id": to_object_id(case_id, field="case_id")})



def mark_summary_verified(
    summary_id,
    *,
    verified_by,
    status: str = "accepted",       # accepted | rejected
) -> dict | None:
    """
    Flip a case summary's human-verification state.
      status='accepted' → human_verified=True, verified_by set, verified_at set
      status='rejected' → human_verified=False, verified_by cleared
    """
    col = get_collection(Collections.AI_CASE_SUMMARY)
    sid = ObjectId(str(summary_id))

    if status == "accepted":
        update = {
            "human_verified": True,
            "verified_by": ObjectId(str(verified_by)),
            "verified_at": utcnow(),
        }
    else:
        update = {
            "human_verified": False,
            "verified_by": None,
            "verified_at": None,
        }

    result = col.update_one({"_id": sid}, {"$set": update})
    if result.matched_count == 0:
        return None

    doc = col.find_one({"_id": sid})
    if doc:
        doc["_id"] = str(doc["_id"])
        doc["case_id"] = str(doc["case_id"])
        if doc.get("verified_by"):
            doc["verified_by"] = str(doc["verified_by"])
    return doc    