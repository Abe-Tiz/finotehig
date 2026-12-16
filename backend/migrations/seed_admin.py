"""Idempotently provision the protected primary system administrator."""

import os
from datetime import datetime, timezone

from core.collections import Collections
from core.database import MongoDB, get_collection
from core.security import hash_password
from config import get_config
from models.role import find_role_by_slug
from models.user_role import assign_role


DEFAULT_ADMIN_EMAIL = "admin@gmail.com"
DEFAULT_ADMIN_PASSWORD = "admin@123"
DEFAULT_ADMIN_NAME = "System Administrator"
DEFAULT_ADMIN_PHONE = "+251911000000"


def _enabled(name: str) -> bool:
    return os.getenv(name, "").strip().lower() in {"1", "true", "yes", "on"}


def run() -> None:
    email = os.getenv("SEED_ADMIN_EMAIL", DEFAULT_ADMIN_EMAIL).strip().lower()
    password = os.getenv("SEED_ADMIN_PASSWORD", DEFAULT_ADMIN_PASSWORD)
    name = os.getenv("SEED_ADMIN_NAME", DEFAULT_ADMIN_NAME).strip()
    phone = os.getenv("SEED_ADMIN_PHONE", DEFAULT_ADMIN_PHONE).strip()
    users = get_collection(Collections.USERS)
    users.create_index(
        "system_admin_key",
        unique=True,
        partialFilterExpression={"system_admin_key": "primary"},
        name="uq_primary_system_admin",
    )

    admin_role = find_role_by_slug("admin")
    if not admin_role:
        raise RuntimeError("Admin role is missing; seed permissions and roles before the system admin.")

    # Keep the existing primary account stable if operators later change the
    # seed email. Re-running this seed never silently changes an existing password.
    user = users.find_one({"system_admin_key": "primary"})
    if user is None:
        user = users.find_one({"email": email})

    now = datetime.now(timezone.utc)
    if user is None:
        phone_owner = users.find_one({"phone": phone, "deleted_at": None})
        if phone_owner:
            raise RuntimeError("SEED_ADMIN_PHONE is already assigned to another account.")
        user_doc = {
            "full_name": name,
            "display_name": name,
            "email": email,
            "phone": phone,
            "password_hash": hash_password(password, rounds=get_config().BCRYPT_ROUNDS),
            "user_type": "admin",
            "status": "active",
            "email_verified": True,
            "phone_verified": True,
            "mfa_enabled": False,
            "mfa_secret": None,
            "failed_login_attempts": 0,
            "is_system_admin": True,
            "system_admin_key": "primary",
            "created_at": now,
            "updated_at": now,
            "deleted_at": None,
        }
        user_id = users.insert_one(user_doc).inserted_id
        action = "created"
    else:
        user_id = user["_id"]
        updates = {
            "user_type": "admin",
            "status": "active",
            "email_verified": True,
            "is_system_admin": True,
            "system_admin_key": "primary",
            "deleted_at": None,
            "updated_at": now,
        }
        if not user.get("password_hash") or _enabled("SEED_ADMIN_RESET_PASSWORD"):
            updates["password_hash"] = hash_password(password, rounds=get_config().BCRYPT_ROUNDS)
        users.update_one({"_id": user_id}, {"$set": updates})
        action = "protected existing account"

    assign_role(
        user_id=user_id,
        role_id=admin_role["_id"],
        assigned_by=user_id,
    )
    print(f"Primary system administrator {action}: {user.get('email') if user else email}")
    print("Existing credentials are preserved. Set SEED_ADMIN_RESET_PASSWORD=true for an intentional reset.")


if __name__ == "__main__":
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
