"""One-shot: create a baseline 'global' row per module.

Run AFTER MongoDB.init() — this is a CLI script, so bootstrap it here.
"""

import os

from core.database import MongoDB
from core.collections import Collections
from core.database import get_collection
from services.ai.module_registry import REGISTRY


def main():
    MongoDB.init(
        uri=os.getenv("MONGO_URI", "mongodb://localhost:27017"),
        db_name=os.getenv("MONGO_DB", "catchy"),
    )
    col = get_collection(Collections.AI_MODULE_CONFIGS)

    for key in REGISTRY:
        existing = col.find_one({
            "module_key": key, "scope_type": "global", "scope_id": None,
        })
        if existing:
            continue
        col.insert_one({
            "module_key": key,
            "scope_type": "global",
            "scope_id": None,
            "enabled": True,
            "config": {},
        })
        print(f"seeded: {key}")

    print("Done.")


if __name__ == "__main__":
    main()