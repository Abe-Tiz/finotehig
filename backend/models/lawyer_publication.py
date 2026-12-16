"""Publications/awards — SRS FR-145."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

PUB_TYPES = ("article", "book", "award", "media", "membership")


def publications_col():
    return get_collection(Collections.LAWYER_PUBLICATIONS)


def create_publication(
    *, lawyer_id, publication_type: str, title: str,
    description: str | None = None, url: str | None = None,
    published_date=None,
) -> dict:
    if publication_type not in PUB_TYPES:
        raise ValueError("Invalid publication_type.")
    doc = {
        "_id": new_object_id(),
        "lawyer_id": ObjectId(str(lawyer_id)),
        "publication_type": publication_type,
        "title": title.strip(),
        "description": description,
        "url": url,
        "published_date": published_date,
        "created_at": utcnow(),
    }
    publications_col().insert_one(doc)
    return doc


def list_for_lawyer(lawyer_id) -> list[dict]:
    return list(publications_col().find({"lawyer_id": ObjectId(str(lawyer_id))})
                .sort("created_at", -1))