from bson import ObjectId
from core.database import get_collection
from core.collections import Collections
from models.base import new_object_id, utcnow
from core.exceptions import NotFoundError, PermissionDeniedError, ValidationError
from core.audit import write_audit

def legal_docs_col():
    return get_collection(Collections.LEGAL_DOCUMENTS)

def legal_categories_col():
    return get_collection(Collections.LEGAL_CATEGORIES)

# ─── CATEGORIES ───
def create_category(*, name: str, description: str, actor_id: str) -> dict:
    if legal_categories_col().find_one({"name": name}):
        raise ValidationError("Category already exists.")
    doc = {
        "_id": new_object_id(),
        "name": name.strip(),
        "description": description.strip() if description else None,
        "created_by": ObjectId(str(actor_id)),
        "created_at": utcnow(),
    }
    legal_categories_col().insert_one(doc)
    write_audit(module="legal_library", action="category_created", entity_type="category", entity_id=doc["_id"], actor_id=actor_id)
    return doc

def list_categories() -> list[dict]:
    cats = list(legal_categories_col().find({}).sort("name", 1))
    for c in cats: c["_id"] = str(c["_id"])
    return cats

def update_category(cat_id: str, updates: dict, actor_id: str, roles: list[str]) -> dict:
    if "lawyer" not in roles and "admin" not in roles:
        raise PermissionDeniedError("Only lawyers and admins can edit categories.")
    updates.pop("_id", None)
    updates.pop("created_at", None)
    updates.pop("created_by", None)
    
    legal_categories_col().update_one({"_id": ObjectId(cat_id)}, {"$set": updates})
    write_audit(module="legal_library", action="category_updated", entity_type="category", entity_id=cat_id, actor_id=actor_id)
    updated = legal_categories_col().find_one({"_id": ObjectId(cat_id)})
    if updated: updated["_id"] = str(updated["_id"])
    return updated

def delete_category(cat_id: str, actor_id: str, roles: list[str]) -> None:
    if "lawyer" not in roles and "admin" not in roles:
        raise PermissionDeniedError("Only lawyers and admins can delete categories.")
    legal_categories_col().delete_one({"_id": ObjectId(cat_id)})
    write_audit(module="legal_library", action="category_deleted", entity_type="category", entity_id=cat_id, actor_id=actor_id)

# ─── DOCUMENTS ───
def create_document(*, title: str, category: str, description: str | None, storage_url: str, file_size: int, checksum: str, encryption_nonce: str, uploaded_by: str) -> dict:
    doc = {
        "_id": new_object_id(),
        "title": title.strip(),
        "category": category,
        "description": description.strip() if description else None,
        "storage_url": storage_url,        # From file_handler
        "file_size": file_size,
        "checksum": checksum,              # From file_handler
        "encryption_nonce": encryption_nonce, # From file_handler
        "uploaded_by": ObjectId(str(uploaded_by)),
        "views": 0,
        "downloads": 0,
        "created_at": utcnow(),
        "updated_at": utcnow(),
    }
    legal_docs_col().insert_one(doc)
    return doc

def get_document(doc_id: str) -> dict:
    doc = legal_docs_col().find_one({"_id": ObjectId(str(doc_id))})
    if not doc: raise NotFoundError("Document not found.")
    return doc

def delete_document(doc_id: str, actor_id: str, roles: list[str]) -> None:
    doc = get_document(doc_id)
    if "admin" not in roles and str(doc["uploaded_by"]) != str(actor_id):
        raise PermissionDeniedError("You can only delete your own documents.")
    legal_docs_col().delete_one({"_id": ObjectId(doc_id)})
    write_audit(module="legal_library", action="doc_deleted", entity_type="document", entity_id=doc_id, actor_id=actor_id)

# ─── STATS & READS ───
def increment_view(doc_id: str) -> None:
    legal_docs_col().update_one({"_id": ObjectId(doc_id)}, {"$inc": {"views": 1}})

def increment_download(doc_id: str) -> None:
    legal_docs_col().update_one({"_id": ObjectId(doc_id)}, {"$inc": {"downloads": 1}})

def list_documents(*, category: str = None, search: str = None, page: int = 1, page_size: int = 20) -> dict:
    q = {}
    if category and category != "All": q["category"] = category
    if search:
        q["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
        ]
        
    total = legal_docs_col().count_documents(q)
    cursor = legal_docs_col().find(q).sort("created_at", -1).skip((page - 1) * page_size).limit(page_size)
    
    items = []
    for doc in cursor:
        doc["_id"] = str(doc["_id"])
        doc["uploaded_by"] = str(doc["uploaded_by"])
        items.append(doc)
    return {"items": items, "total": total, "page": page, "page_size": page_size}

def get_admin_stats() -> dict:
    total_docs = legal_docs_col().count_documents({})
    total_cats = legal_categories_col().count_documents({})
    
    pipeline = [{"$group": {"_id": None, "views": {"$sum": "$views"}, "downloads": {"$sum": "$downloads"}}}]
    res = list(legal_docs_col().aggregate(pipeline))
    
    return {
        "total_documents": total_docs,
        "total_categories": total_cats,
        "total_views": res[0]["views"] if res else 0,
        "total_downloads": res[0]["downloads"] if res else 0,
    }



def get_admin_stats() -> dict:
    """Global stats for Admin."""
    total_docs = legal_docs_col().count_documents({})
    total_cats = legal_categories_col().count_documents({})
    
    pipeline = [{"$group": {"_id": None, "views": {"$sum": "$views"}, "downloads": {"$sum": "$downloads"}}}]
    res = list(legal_docs_col().aggregate(pipeline))
    
    return {
        "total_documents": total_docs,
        "total_categories": total_cats,
        "total_views": res[0]["views"] if res else 0,
        "total_downloads": res[0]["downloads"] if res else 0,
        "is_admin": True
    }

def get_lawyer_stats(lawyer_id: str) -> dict:
    """Personal stats for a specific Lawyer."""
    match_stage = {"uploaded_by": ObjectId(str(lawyer_id))}
    
    total_docs = legal_docs_col().count_documents(match_stage)
    
    pipeline = [
        {"$match": match_stage},
        {"$group": {"_id": None, "views": {"$sum": "$views"}, "downloads": {"$sum": "$downloads"}}}
    ]
    res = list(legal_docs_col().aggregate(pipeline))
    
    return {
        "total_documents": total_docs,
        "total_categories": legal_categories_col().count_documents({}), # Categories are global
        "total_views": res[0]["views"] if res else 0,
        "total_downloads": res[0]["downloads"] if res else 0,
        "is_admin": False
    }    