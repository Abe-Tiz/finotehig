"""Seed default case categories — SRS FR-6."""

import os
import sys
from dotenv import load_dotenv

# ✅ Ensure we can import from the backend root
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from core.collections import Collections
from core.database import MongoDB, get_collection
from models.base import new_object_id, utcnow

load_dotenv()

CATEGORIES = [
    ("Family Law", "የቤተሰብ ህግ"),
    ("Criminal Law", "የወንጀል ህግ"),
    ("Civil Law", "የፍትሐብሔር ህግ"),
    ("Corporate & Commercial", "የንግድ ህግ"),
    ("Labor & Employment", "የሠራተኛ ህግ"),
    ("Real Estate & Property", "የሪል እስቴት ህግ"),
    ("Immigration", "የኢሚግሬሽን ህግ"),
    ("Intellectual Property", "የአእምሮ ንብረት"),
    ("Tax Law", "የታክስ ህግ"),
    ("Contract & Agreement", "የውል ስምምነት"),
]


def run():
    coll = get_collection(Collections.CASE_CATEGORIES)
    inserted = 0
    for name, name_am in CATEGORIES:
        if coll.find_one({"name": name}):
            continue
        coll.insert_one({
            "_id": new_object_id(),
            "name": name,
            "name_am": name_am,
            "parent_category_id": None,
            "description": f"{name} cases",
            "is_active": True,
            "created_at": utcnow(),
        })
        inserted += 1
    print(f"✅ Seeded {inserted} case categories (total {coll.count_documents({})}).")


if __name__ == "__main__":
    # ✅ FIX: Initialize MongoDB directly instead of create_app() 
    # This avoids the Eventlet + SSL + PyMongo RecursionError
    MongoDB.init(
        uri=os.getenv("MONGO_URI"), 
        db_name=os.getenv("MONGO_DB_NAME", "catchy_finote_hig")
    )
    run()