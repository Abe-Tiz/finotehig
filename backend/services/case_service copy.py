"""
Case service — SRS §3.1 (FR-1 → FR-9).
"""

from __future__ import annotations

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    BusinessRuleError,
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from core.logger import get_logger
from core.pagination import paginate
from core.database import get_collection
from core.collections import Collections
from core.feature_flags import is_payments_enabled, SCOPE_GLOBAL
from models.case import (
    CASE_STATUSES,
    create_case,
    find_case,
    find_case_by_number,
    close_case,
    archive_case,
    soft_delete_case,
    update_case,
    list_cases,
)
from models.case_note import create_note, list_notes, update_note, delete_note
from models.case_timeline_event import add_event, list_timeline
from models.case_category import list_categories, find_category
from models.user import find_by_id

from services.notification_service import notify

log = get_logger(__name__)


# ==================================================================
# Access helpers
# ==================================================================
def _assert_access(case: dict, actor_id: str, roles: list[str]):
    """FR-3/FR-5: only assigned lawyer, involved customer, or admin can access."""
    if "admin" in roles:
        return
    if "lawyer" in roles and str(case["lawyer_id"]) == str(actor_id):
        return
    if "customer" in roles and str(case["customer_id"]) == str(actor_id):
        return
    raise PermissionDeniedError("You do not have access to this case.")


def _assert_lawyer_or_admin(case: dict, actor_id: str, roles: list[str]):
    if "admin" in roles:
        return
    if "lawyer" in roles and str(case["lawyer_id"]) == str(actor_id):
        return
    raise PermissionDeniedError("Only the assigned lawyer can modify this case.")


# ==================================================================
# Categories
# ==================================================================
def get_categories() -> list[dict]:
    return list_categories()


# ==================================================================
# CRUD
# ==================================================================
def create_new_case(
    *,
    title: str,
    description: str | None,
    lawyer_id: str,
    customer_id: str,
    category_id: str | None,
    tags: list[str] | None,
    priority: str,
    actor_id: str,
) -> dict:
    if not title or len(title.strip()) < 3:
        raise ValidationError("title must be at least 3 characters.")
    if find_by_id(customer_id) is None:
        raise NotFoundError("Customer not found.")
    if category_id and find_category(category_id) is None:
        raise NotFoundError("Category not found.")

    pilot = not is_payments_enabled(SCOPE_GLOBAL)
    case = create_case(
        title=title,
        description=description,
        lawyer_id=lawyer_id,
        customer_id=customer_id,
        category_id=category_id,
        tags=tags or [],
        priority=priority,
        pilot_mode=pilot,
        created_by=actor_id,
    )

    add_event(
        case_id=case["_id"],
        event_type="status_change",
        actor_id=actor_id,
        description=f"Case created with status 'open'",
        metadata={"status": "open"},
    )
    write_audit(
        module="case",
        action="created",
        entity_type="case",
        entity_id=case["_id"],
        after_state={"case_number": case["case_number"], "title": title},
        actor_id=ObjectId(actor_id),
    )

        # after write_audit(...)
    notify(
        user_id=case["customer_id"],
        template_code="case.created",
        payload={
            "case_number": case["case_number"],
            "title": case["title"],
        },
        channels=("in_app", "email"),
    )
    return case


def get_case(*, case_id: str, actor_id: str, roles: list[str]) -> dict:
    case = find_case(case_id)
    if not case:
        raise NotFoundError("Case not found.")
    _assert_access(case, actor_id, roles)
    return case


def search_cases(*, actor_id: str, roles: list[str], page: int = 1,
                 page_size: int = 20, status: str | None = None,
                 category_id: str | None = None, tags: list[str] | None = None,
                 search: str | None = None, scope: str = "own") -> dict:
    query: dict = {"deleted_at": None}
    if "admin" not in roles or scope == "own":
        if "lawyer" in roles:
            query["lawyer_id"] = ObjectId(actor_id)
        elif "customer" in roles:
            query["customer_id"] = ObjectId(actor_id)

    if status:
        query["status"] = status
    if category_id:
        query["category_id"] = ObjectId(str(category_id))
    if tags:
        query["tags"] = {"$in": tags}
    if search:
        query["$or"] = [
            {"case_number": {"$regex": search, "$options": "i"}},
            {"title": {"$regex": search, "$options": "i"}},
        ]

    return paginate(
        collection=get_collection(Collections.CASES),
        query=query,
        page=page,
        page_size=page_size,
        sort=[("created_at", -1)],
    )


def edit_case(*, case_id: str, updates: dict, actor_id: str, roles: list[str]) -> dict:
    case = find_case(case_id)
    if not case:
        raise NotFoundError("Case not found.")
    _assert_lawyer_or_admin(case, actor_id, roles)

    allowed = {"title", "description", "category_id", "tags", "priority"}
    filtered = {k: v for k, v in updates.items() if k in allowed}
    if not filtered:
        raise ValidationError("No valid fields to update.")

    if "priority" in filtered and filtered["priority"] not in ("low", "medium", "high"):
        raise ValidationError("Invalid priority.")

    before = {k: case.get(k) for k in filtered}
    updated = update_case(case_id, filtered)

    add_event(
        case_id=case["_id"],
        event_type="other",
        actor_id=actor_id,
        description=f"Case fields updated: {', '.join(filtered.keys())}",
        metadata={"before": _stringify(before), "after": _stringify(filtered)},
    )
    write_audit(
        module="case",
        action="updated",
        entity_type="case",
        entity_id=case["_id"],
        before_state=_stringify(before),
        after_state=_stringify(filtered),
        actor_id=ObjectId(actor_id),
    )
    return updated


def change_status(*, case_id: str, new_status: str, actor_id: str, roles: list[str]) -> dict:
    if new_status not in CASE_STATUSES:
        raise ValidationError(f"Invalid status. Allowed: {CASE_STATUSES}")
    case = find_case(case_id)
    if not case:
        raise NotFoundError("Case not found.")
    _assert_lawyer_or_admin(case, actor_id, roles)
    if case["status"] == "closed" and new_status != "archived":
        raise BusinessRuleError("Closed cases can only be archived.")

    before = case["status"]
    if new_status == "closed":
        updated = close_case(case_id)
    elif new_status == "archived":
        updated = archive_case(case_id)
    else:
        updated = update_case(case_id, {"status": new_status})

    add_event(
        case_id=case["_id"],
        event_type="status_change",
        actor_id=actor_id,
        description=f"Status changed from '{before}' to '{new_status}'",
        metadata={"before": before, "after": new_status},
    )
    write_audit(
        module="case",
        action="status_changed",
        entity_type="case",
        entity_id=case["_id"],
        before_state={"status": before},
        after_state={"status": new_status},
        actor_id=ObjectId(actor_id),
    )

        # after write_audit(...)
    notify(
        user_id=case["customer_id"],
        template_code="case.status_changed",
        payload={
            "case_number": case["case_number"],
            "old_status": before,
            "new_status": new_status,
        },
        channels=("in_app", "email"),
    )
    return updated


def remove_case(*, case_id: str, actor_id: str, roles: list[str]) -> None:
    case = find_case(case_id)
    if not case:
        raise NotFoundError("Case not found.")
    _assert_lawyer_or_admin(case, actor_id, roles)
    soft_delete_case(case_id)
    write_audit(
        module="case",
        action="deleted",
        entity_type="case",
        entity_id=case["_id"],
        before_state={"status": case["status"]},
        actor_id=ObjectId(actor_id),
    )


# ==================================================================
# Notes
# ==================================================================
def add_case_note(*, case_id: str, content: str, is_private: bool,
                  attachments: list | None, actor_id: str, roles: list[str]) -> dict:
    case = find_case(case_id)
    if not case:
        raise NotFoundError("Case not found.")
    _assert_access(case, actor_id, roles)
    if "customer" in roles and is_private:
        raise PermissionDeniedError("Customers cannot create private notes.")

    note = create_note(
        case_id=case_id,
        author_id=actor_id,
        content=content,
        is_private=is_private,
        attachments=attachments,
    )
    add_event(
        case_id=case["_id"],
        event_type="note_added",
        actor_id=actor_id,
        description="A note was added",
        metadata={"note_id": str(note["_id"]), "private": is_private},
    )
    write_audit(
        module="case",
        action="note_added",
        entity_type="case",
        entity_id=case["_id"],
        after_state={"note_id": str(note["_id"])},
        actor_id=ObjectId(actor_id),
    )

        # after write_audit(...)
    if not is_private:
        notify(
            user_id=case["customer_id"],
            template_code="case.note_added",
            payload={"case_number": case["case_number"]},
            channels=("in_app",),
        )
        
    return note


def get_case_notes(*, case_id: str, actor_id: str, roles: list[str]) -> list[dict]:
    case = find_case(case_id)
    if not case:
        raise NotFoundError("Case not found.")
    _assert_access(case, actor_id, roles)
    return list_notes(case_id, viewer_id=actor_id, is_lawyer=("lawyer" in roles or "admin" in roles))


def edit_case_note(*, note_id: str, content: str, actor_id: str) -> dict:
    from models.case_note import notes_col
    note = notes_col().find_one({"_id": ObjectId(str(note_id))})
    if not note:
        raise NotFoundError("Note not found.")
    if str(note["author_id"]) != str(actor_id):
        raise PermissionDeniedError("Only the author can edit this note.")
    updated = update_note(note_id, {"content": content})
    write_audit(
        module="case",
        action="note_updated",
        entity_type="case_note",
        entity_id=note["_id"],
        actor_id=ObjectId(actor_id),
    )
    return updated


def remove_case_note(*, note_id: str, actor_id: str) -> None:
    from models.case_note import notes_col
    note = notes_col().find_one({"_id": ObjectId(str(note_id))})
    if not note:
        raise NotFoundError("Note not found.")
    if str(note["author_id"]) != str(actor_id):
        raise PermissionDeniedError("Only the author can delete this note.")
    delete_note(note_id)
    write_audit(
        module="case",
        action="note_deleted",
        entity_type="case_note",
        entity_id=note["_id"],
        actor_id=ObjectId(actor_id),
    )


# ==================================================================
# Timeline
# ==================================================================
def get_case_timeline(*, case_id: str, actor_id: str, roles: list[str]) -> list[dict]:
    case = find_case(case_id)
    if not case:
        raise NotFoundError("Case not found.")
    _assert_access(case, actor_id, roles)
    return list_timeline(case_id)


# ==================================================================
# Helpers
# ==================================================================
def _stringify(d: dict) -> dict:
    out = {}
    for k, v in d.items():
        if isinstance(v, ObjectId):
            out[k] = str(v)
        else:
            out[k] = v
    return out