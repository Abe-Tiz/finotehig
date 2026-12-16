"""AI drafts (FR-155) — contracts, legal opinions, letters."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

DRAFT_TYPES = (
    "contract",
    "legal_opinion",
    "letter",
    "demand_letter",
    "memo",
    "pleading",
    "nda",
    "employment_agreement",
    "service_agreement",
    "lease",
    "power_of_attorney",
    "settlement_agreement",
    "custom",
)
DRAFT_STATUS = ("draft", "reviewed", "accepted", "rejected")


def drafts_col():
    return get_collection(Collections.AI_DRAFTS)


def create_draft(
    *,
    user_id,
    draft_type: str,
    input_prompt: str,
    generated_content: str,
    model_version: str,
) -> dict:
    if draft_type not in DRAFT_TYPES:
        raise ValidationError(
            f"Invalid draft_type '{draft_type}'. "
            f"Valid types: {', '.join(DRAFT_TYPES)}."
        )
    doc = {
        "_id": new_object_id(),
        "user_id": ObjectId(str(user_id)),
        "draft_type": draft_type,
        "input_prompt": input_prompt,
        "generated_content": generated_content,
        "model_version": model_version,
        "status": "draft",
        "reviewed_by": None,
        "created_at": utcnow(),
    }
    drafts_col().insert_one(doc)
    return doc


from core.objectid import to_object_id

def find_draft(draft_id):
    return drafts_col().find_one({"_id": to_object_id(draft_id, field="draft_id")})

def list_drafts(user_id, limit: int = 50) -> list[dict]:
    """
    List drafts owned by a user.

    Drafts are stored with `lawyer_id` as a plain string (see ai_draft_service).
    The `$or` + string comparison below also picks up any legacy docs written
    with `user_id`, so existing data doesn't disappear.
    """
    uid = str(user_id)
    return list(
        drafts_col()
        .find({
            "$or": [
                {"lawyer_id": uid},
                {"user_id": uid},
            ]
        })
        .sort("created_at", -1)
        .limit(limit)
    )
def set_draft_status(draft_id, status: str, *, reviewed_by=None) -> dict | None:
    if status not in DRAFT_STATUS:
        raise ValueError("Invalid status.")
    update = {
        "status": status,
        "updated_at": utcnow(),
        }
    if reviewed_by:
        update["reviewed_by"] = ObjectId(str(reviewed_by))   # ← ObjectId, not str

    drafts_col().update_one({"_id": ObjectId(str(draft_id))}, {"$set": update})
    return find_draft(draft_id)