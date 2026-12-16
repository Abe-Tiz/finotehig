import os
from bson import ObjectId
from werkzeug.utils import secure_filename
from core.database import get_collection
from core.collections import Collections
from core.exceptions import NotFoundError, ValidationError
from models.base import new_object_id, utcnow

def legal_docs_col():
    return get_collection(Collections.LEGAL_DOCUMENTS)

def legal_categories_col():
    return get_collection(Collections.LEGAL_CATEGORIES)

# Directory to store raw files (Make sure this folder exists)
UPLOAD_FOLDER = "static/uploads/legal_docs"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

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
    return doc

def list_categories() -> list[dict]:
    cats = list(legal_categories_col().find({}).sort("name", 1))
    for c in cats: c["_id"] = str(c["_id"])
    return cats

def update_category(cat_id: str, updates: dict, actor_id: str, roles: list[str]) -> dict:
    if "lawyer" not in roles and "admin" not in roles:
        raise ValidationError("Only lawyers and admins can edit categories.")
    updates.pop("_id", None)
    updates.pop("created_at", None)
    updates.pop("created_by", None)
    
    legal_categories_col().update_one({"_id": ObjectId(cat_id)}, {"$set": updates})
    updated = legal_categories_col().find_one({"_id": ObjectId(cat_id)})
    if updated: updated["_id"] = str(updated["_id"])
    return updated

def delete_category(cat_id: str, actor_id: str, roles: list[str]) -> None:
    if "lawyer" not in roles and "admin" not in roles:
        raise ValidationError("Only lawyers and admins can delete categories.")
    legal_categories_col().delete_one({"_id": ObjectId(cat_id)})

# ─── DOCUMENTS (NO ENCRYPTION) ───
def upload_legal_document(*, title: str, category: str, description: str | None, file_obj, original_filename: str, uploaded_by: str) -> dict:
    # 1. Save file normally to disk
    filename = secure_filename(f"{int(os.path.getmtime('.'))}_{original_filename}")
    filepath = os.path.join(UPLOAD_FOLDER, filename)
    file_obj.save(filepath)

    # 2. Create DB record
    doc = {
        "_id": new_object_id(),
        "title": title.strip(),
        "category": category,
        "description": description.strip() if description else None,
        "file_url": f"/{filepath}", 
        "storage_url": filepath, # Store raw path for sending
        "file_size": os.path.getsize(filepath), 
        "uploaded_by": ObjectId(str(uploaded_by)),
        "views": 0,
        "downloads": 0,
        "created_at": utcnow(),
        "updated_at": utcnow(),
    }
    legal_docs_col().insert_one(doc)
    return doc




def get_legal_document_file(*, doc_id: str, action: str = "view"):
    doc = legal_docs_col().find_one({"_id": ObjectId(str(doc_id))})
    if not doc:
        raise NotFoundError("Document not found.")
        
    # Get the raw file path from DB
    file_path = doc.get("storage_url")
    
    if not file_path or not os.path.exists(file_path):
        raise ValidationError("Physical file not found on server.")

    # Increment stats
    if action == "view":
        legal_docs_col().update_one({"_id": doc["_id"]}, {"$inc": {"views": 1}})
    elif action == "download":
        legal_docs_col().update_one({"_id": doc["_id"]}, {"$inc": {"downloads": 1}})
        
    return file_path, doc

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

# ─── STATS ───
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
        "is_admin": True
    }

def get_lawyer_stats(lawyer_id: str) -> dict:
    match_stage = {"uploaded_by": ObjectId(str(lawyer_id))}
    total_docs = legal_docs_col().count_documents(match_stage)
    pipeline = [{"$match": match_stage}, {"$group": {"_id": None, "views": {"$sum": "$views"}, "downloads": {"$sum": "$downloads"}}}]
    res = list(legal_docs_col().aggregate(pipeline))
    
    return {
        "total_documents": total_docs,
        "total_categories": legal_categories_col().count_documents({}),
        "total_views": res[0]["views"] if res else 0,
        "total_downloads": res[0]["downloads"] if res else 0,
        "is_admin": False
    }