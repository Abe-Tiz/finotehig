"""
Backfill `storage_mode` for pre-existing credentials.
Documents with `document_url` → treated as "link"; else "upload".
"""

from core.collections import Collections
from core.database import get_collection
from models.base import utcnow


def run():
    coll = get_collection(Collections.LAWYER_CREDENTIALS)
    updated = 0

    for c in coll.find({"storage_mode": {"$exists": False}}):
        mode = "link" if c.get("document_url") else "upload"
        coll.update_one(
            {"_id": c["_id"]},
            {"$set": {
                "storage_mode": mode,
                "external_url": c.get("document_url"),
                "external_source": None,
                "credential_id_external": None,
                "document_id": None,
                "updated_at": utcnow(),
            }},
        )
        updated += 1

    print(f"✅ Backfilled {updated} credentials.")


if __name__ == "__main__":
    from app import create_app
    create_app()
    run()