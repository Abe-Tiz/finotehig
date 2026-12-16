"""
One-off migration: grant ALL current permissions to the admin role.
Safe to re-run — uses upsert. Use after seeding new permissions (Phase 2+).
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import utcnow


def run():
    roles_col = get_collection(Collections.ROLES)
    perms_col = get_collection(Collections.PERMISSIONS)
    rp_col = get_collection(Collections.ROLE_PERMISSIONS)

    admin = roles_col.find_one({"slug": "admin", "deleted_at": None})
    if not admin:
        print("❌ Admin role not found. Run seed_roles.py first.")
        return

    all_perms = list(perms_col.find({}, {"_id": 1, "code": 1}))
    now = utcnow()
    granted = 0

    for p in all_perms:
        result = rp_col.update_one(
            {"role_id": admin["_id"], "permission_id": p["_id"]},
            {
                "$setOnInsert": {
                    "role_id": admin["_id"],
                    "permission_id": p["_id"],
                    "granted_at": now,
                    "granted_by": admin["_id"],  # system
                }
            },
            upsert=True,
        )
        if result.upserted_id:
            granted += 1

    total = rp_col.count_documents({"role_id": admin["_id"]})
    print(f"✅ Grant-all to admin complete.")
    print(f"   Newly granted : {granted}")
    print(f"   Total perms   : {total} / {len(all_perms)}")


if __name__ == "__main__":
    from app import create_app
    create_app()
    run()