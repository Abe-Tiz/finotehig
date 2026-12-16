"""Seed sample CLE courses for demo/testing."""

from bson import ObjectId

from core.collections import Collections
from core.database import MongoDB, get_collection
from models.base import new_object_id, utcnow


SAMPLE_COURSES = [
    {
        "title": "Commercial Contract Fundamentals",
        "title_am": "የንግድ ውል መሠረታዊ ነገሮች",
        "description": "Foundational course on Ethiopian commercial contract law.",
        "target_audience": "lawyer",
        "is_cle_accredited": True,
        "cle_credit_hours": 4.5,
        "difficulty": "beginner",
        "language": "en",
        "learning_outcomes": [
            "Understand contract formation requirements",
            "Draft enforceable commercial contracts",
            "Recognize common contract pitfalls",
        ],
        "estimated_duration_minutes": 240,
    },
    {
        "title": "Introduction to Ethiopian Family Law",
        "title_am": "የኢትዮጵያ የቤተሰብ ህግ መግቢያ",
        "description": "An introduction for citizens to family law principles.",
        "target_audience": "customer",
        "is_cle_accredited": False,
        "difficulty": "beginner",
        "language": "am",
        "learning_outcomes": [
            "Understand marriage and divorce basics",
            "Know your legal rights",
        ],
        "estimated_duration_minutes": 90,
    },
]


def run():
    coll = get_collection(Collections.COURSES)
    inserted = 0
    for c in SAMPLE_COURSES:
        if coll.find_one({"title": c["title"]}):
            continue
        doc = {
            "_id": new_object_id(),
            "instructor_id": None,   # admin will assign
            "price_minor": 0,
            "is_free": True,
            "tags": [],
            "prerequisites": [],
            "cover_image_url": None,
            "description_am": None,
            "status": "draft",
            "enrollment_count": 0,
            "completion_count": 0,
            "avg_rating": None,
            "rating_count": 0,
            "created_at": utcnow(),
            "updated_at": utcnow(),
            "published_at": None,
            **c,
        }
        coll.insert_one(doc)
        inserted += 1

    print(f"✅ Seeded {inserted} sample courses (total {coll.count_documents({})})")


if __name__ == "__main__":
    import os
    from dotenv import load_dotenv
    from pathlib import Path
    backend_dir = Path(__file__).resolve().parents[1]
    load_dotenv(backend_dir / ".env")
    load_dotenv(backend_dir.parent / ".env")
    uri = os.getenv("MONGO_URI")
    if not uri:
        raise SystemExit("MONGO_URI is not set.")
    MongoDB.init(uri=uri, db_name=os.getenv("MONGO_DB_NAME", "catchy_finote_hig"))
    run()
