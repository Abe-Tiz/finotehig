"""Course models — SRS §3.18."""
import secrets
from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

AUDIENCES = ("lawyer", "customer", "both")
COURSE_STATUSES = ("draft", "published", "archived")
LESSON_TYPES = ("video", "text", "pdf")
ENROLL_STATUSES = ("enrolled", "in_progress", "completed", "dropped")
DIFFICULTY_LEVELS = ("beginner", "intermediate", "advanced")

def courses_col(): return get_collection(Collections.COURSES)
def modules_col(): return get_collection(Collections.COURSE_MODULES)
def lessons_col(): return get_collection(Collections.COURSE_LESSONS)
def quizzes_col(): return get_collection(Collections.COURSE_QUIZZES)
def enrollments_col(): return get_collection(Collections.COURSE_ENROLLMENTS)
def progress_col(): return get_collection(Collections.COURSE_PROGRESS)
def attempts_col(): return get_collection(Collections.COURSE_QUIZ_ATTEMPTS)
def certificates_col(): return get_collection(Collections.COURSE_CERTIFICATES)
def course_ratings_col(): return get_collection(Collections.COURSE_RATINGS)

# ==================================================================
# COURSE
# ==================================================================
def create_course(*, title: str, instructor_id, target_audience="both", **kwargs) -> dict:
    if target_audience not in AUDIENCES: raise ValueError("Invalid target_audience")
    now = utcnow()
    doc = {
        "_id": new_object_id(), "title": title.strip(),
        "instructor_id": ObjectId(str(instructor_id)), 
        "target_audience": target_audience, "status": "draft",
        "enrollment_count": 0, "completion_count": 0, "avg_rating": None, "rating_count": 0,
        "created_at": now, "updated_at": now, "published_at": None,
        **kwargs
    }
    courses_col().insert_one(doc)
    return doc

def find_course(course_id): 
    try:
        return courses_col().find_one({"_id": ObjectId(str(course_id))})
    except Exception:
        return None

def list_courses(
    *, status=None, audience=None, instructor_id=None, language=None,
    difficulty=None, tags=None, is_cle_accredited=None, search=None
) -> list[dict]:
    q = {}
    if status: q["status"] = status
    if audience: q["target_audience"] = {"$in": [audience, "both"]}
    if instructor_id: q["instructor_id"] = ObjectId(str(instructor_id))
    if language: q["language"] = language
    if difficulty: q["difficulty"] = difficulty
    if tags: q["tags"] = {"$in": tags}
    if is_cle_accredited is not None: q["is_cle_accredited"] = is_cle_accredited
    
    if search:
        q["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"summary": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
        ]
        
    return list(courses_col().find(q).sort("created_at", -1))

def update_course(course_id, updates: dict) -> dict:
    updates.pop("_id", None); updates.pop("instructor_id", None)
    updates["updated_at"] = utcnow()
    courses_col().update_one({"_id": ObjectId(str(course_id))}, {"$set": updates})
    return find_course(course_id)

def set_course_status(course_id, status: str):
    updates = {"status": status, "updated_at": utcnow()}
    if status == "published": updates["published_at"] = utcnow()
    courses_col().update_one({"_id": ObjectId(str(course_id))}, {"$set": updates})

# ==================================================================
# MODULES & LESSONS
# ==================================================================
def create_module(*, course_id, title, order_index=0, **kwargs):
    doc = {"_id": new_object_id(), "course_id": ObjectId(str(course_id)), "title": title, "order_index": order_index, "created_at": utcnow(), **kwargs}
    modules_col().insert_one(doc)
    return doc

def list_modules(course_id): return list(modules_col().find({"course_id": ObjectId(str(course_id))}).sort("order_index", 1))
def find_module(module_id): 
    try:
        return modules_col().find_one({"_id": ObjectId(str(module_id))})
    except Exception:
        return None

def update_module(module_id, updates: dict):
    updates.pop("_id", None); updates.pop("course_id", None)
    updates["updated_at"] = utcnow()
    modules_col().update_one({"_id": ObjectId(str(module_id))}, {"$set": updates})
    return find_module(module_id)

def delete_module(module_id):
    m = find_module(module_id)
    if not m: return
    lessons_col().delete_many({"module_id": m["_id"]})
    quizzes_col().delete_many({"module_id": m["_id"]})
    modules_col().delete_one({"_id": m["_id"]})

def create_lesson(*, module_id, title, lesson_type=None, content_type=None, video_url=None, pdf_url=None, content=None, text_content=None, content_url=None, order_index=0, **kwargs):
    lt = lesson_type or content_type or "video"
    if lt not in LESSON_TYPES: raise ValueError("Invalid lesson_type")
    c_url = content_url or (video_url if lt == "video" else pdf_url)
    c_text = text_content if text_content is not None else content
    doc = {
        "_id": new_object_id(), "module_id": ObjectId(str(module_id)), "title": title,
        "lesson_type": lt, "content_type": lt,
        "video_url": c_url if lt == "video" else video_url,
        "pdf_url": c_url if lt == "pdf" else pdf_url, 
        "content_url": c_url,
        "content": c_text, "text_content": c_text,
        "order_index": order_index, "created_at": utcnow(), **kwargs
    }
    lessons_col().insert_one(doc)
    return doc

def list_lessons(module_id): return list(lessons_col().find({"module_id": ObjectId(str(module_id))}).sort("order_index", 1))
def find_lesson(lesson_id): 
    try:
        return lessons_col().find_one({"_id": ObjectId(str(lesson_id))})
    except Exception:
        return None

def update_lesson(lesson_id, updates: dict):
    updates.pop("_id", None); updates.pop("module_id", None)
    if "content_type" in updates and "lesson_type" not in updates:
        updates["lesson_type"] = updates["content_type"]
    if "lesson_type" in updates and "content_type" not in updates:
        updates["content_type"] = updates["lesson_type"]
    if "text_content" in updates and "content" not in updates:
        updates["content"] = updates["text_content"]
    if "content" in updates and "text_content" not in updates:
        updates["text_content"] = updates["content"]
    if "content_url" in updates:
        lt = updates.get("lesson_type")
        if lt == "video" or not updates.get("video_url"): updates["video_url"] = updates["content_url"]
        if lt == "pdf" or not updates.get("pdf_url"): updates["pdf_url"] = updates["content_url"]
    updates["updated_at"] = utcnow()
    lessons_col().update_one({"_id": ObjectId(str(lesson_id))}, {"$set": updates})
    return find_lesson(lesson_id)

def delete_lesson(lesson_id): lessons_col().delete_one({"_id": ObjectId(str(lesson_id))})

# ==================================================================
# QUIZZES & ATTEMPTS
# ==================================================================
def create_quiz(*, module_id, title, questions, passing_score=70, max_attempts=0, shuffle_questions=False, time_limit_minutes=None, **kwargs):
    existing = find_quiz_by_module(module_id)
    if existing:
        from core.exceptions import DuplicateError
        raise DuplicateError("A quiz already exists for this module.")
    doc = {
        "_id": new_object_id(),
        "module_id": ObjectId(str(module_id)),
        "title": title,
        "questions": questions,
        "passing_score": passing_score,
        "max_attempts": max_attempts,
        "shuffle_questions": shuffle_questions,
        "time_limit_minutes": time_limit_minutes,
        "created_at": utcnow(),
        "updated_at": utcnow(),
        **kwargs
    }
    quizzes_col().insert_one(doc)
    return doc

def find_quiz_by_module(module_id):
    try:
        return quizzes_col().find_one({"module_id": ObjectId(str(module_id))})
    except Exception:
        return None

def find_quiz(quiz_id):
    try:
        return quizzes_col().find_one({"_id": ObjectId(str(quiz_id))})
    except Exception:
        return None

def update_quiz(quiz_id, updates: dict):
    updates.pop("_id", None); updates.pop("module_id", None)
    updates["updated_at"] = utcnow()
    quizzes_col().update_one({"_id": ObjectId(str(quiz_id))}, {"$set": updates})
    return find_quiz(quiz_id)

def create_quiz_attempt(*, quiz_id, module_id, user_id, score, passed, answers, detail=None, **kwargs):
    doc = {
        "_id": new_object_id(),
        "quiz_id": ObjectId(str(quiz_id)),
        "module_id": ObjectId(str(module_id)),
        "user_id": ObjectId(str(user_id)),
        "score": score,
        "passed": passed,
        "answers": answers,
        "detail": detail or [],
        "attempted_at": utcnow(),
        **kwargs
    }
    attempts_col().insert_one(doc)
    return doc

def list_quiz_attempts(*, module_id, user_id):
    return list(attempts_col().find({
        "module_id": ObjectId(str(module_id)),
        "user_id": ObjectId(str(user_id))
    }).sort("attempted_at", -1))

def has_user_passed_quiz(*, module_id, user_id):
    return attempts_col().find_one({
        "module_id": ObjectId(str(module_id)),
        "user_id": ObjectId(str(user_id)),
        "passed": True
    }) is not None

# ==================================================================
# CERTIFICATES
# ==================================================================
def _generate_cert_code():
    part1 = secrets.token_hex(2).upper()
    part2 = secrets.token_hex(2).upper()
    part3 = secrets.token_hex(2).upper()
    return f"CRS-{part1}-{part2}-{part3}"

def create_certificate(*, course_id, user_id, cle_credit_hours=0):
    existing = find_certificate(course_id, user_id)
    if existing:
        return existing
    code = _generate_cert_code()
    doc = {
        "_id": new_object_id(),
        "certificate_code": code,
        "verification_code": code,
        "course_id": ObjectId(str(course_id)),
        "user_id": ObjectId(str(user_id)),
        "cle_credit_hours": float(cle_credit_hours or 0),
        "issued_at": utcnow(),
    }
    certificates_col().insert_one(doc)
    return doc

def find_certificate_by_code(code):
    return certificates_col().find_one({"$or": [{"certificate_code": code}, {"verification_code": code}]})

def find_certificate(course_id, user_id):
    try:
        return certificates_col().find_one({
            "course_id": ObjectId(str(course_id)),
            "user_id": ObjectId(str(user_id))
        })
    except Exception:
        return None

def list_user_certificates(user_id):
    return list(certificates_col().find({"user_id": ObjectId(str(user_id))}).sort("issued_at", -1))

# ==================================================================
# ENROLLMENT & PROGRESS
# ==================================================================
def enroll_student(*, course_id, user_id):
    cid = ObjectId(str(course_id))
    uid = ObjectId(str(user_id))
    doc = {
        "_id": new_object_id(), "course_id": cid, "user_id": uid,
        "status": "enrolled", "progress_percent": 0, "lessons_completed": 0, 
        "enrolled_at": utcnow(), "last_activity_at": utcnow()
    }
    enrollments_col().update_one({"course_id": cid, "user_id": uid}, {"$setOnInsert": doc}, upsert=True)
    return enrollments_col().find_one({"course_id": cid, "user_id": uid})

def find_enrollment(course_id, user_id):
    try:
        return enrollments_col().find_one({"course_id": ObjectId(str(course_id)), "user_id": ObjectId(str(user_id))})
    except Exception:
        return None

def list_enrollments(user_id):
    return list(enrollments_col().find({"user_id": ObjectId(str(user_id))}).sort("last_activity_at", -1))

def mark_lesson_complete(*, enrollment_id, lesson_id):
    progress_col().update_one(
        {"enrollment_id": ObjectId(str(enrollment_id)), "lesson_id": ObjectId(str(lesson_id))},
        {"$set": {"completed": True, "completed_at": utcnow()}}, upsert=True
    )

def count_completed_lessons(enrollment_id):
    return progress_col().count_documents({"enrollment_id": ObjectId(str(enrollment_id)), "completed": True})

def list_completed_lesson_ids(enrollment_id):
    return [p["lesson_id"] for p in progress_col().find({"enrollment_id": ObjectId(str(enrollment_id)), "completed": True})]

def update_progress(*, enrollment_id, progress_percent, lessons_completed):
    update = {"progress_percent": progress_percent, "lessons_completed": lessons_completed, "last_activity_at": utcnow()}
    if progress_percent >= 100: update["status"] = "completed"
    enrollments_col().update_one({"_id": ObjectId(str(enrollment_id))}, {"$set": update})
    return enrollments_col().find_one({"_id": ObjectId(str(enrollment_id))})

# ==================================================================
# RATINGS & REVIEWS
# ==================================================================
def create_or_update_course_rating(*, course_id, user_id, rating: int, review: str = None, user_name: str = None, user_type: str = None) -> dict:
    cid = ObjectId(str(course_id))
    uid = ObjectId(str(user_id))
    score = max(1, min(5, int(rating)))
    now = utcnow()
    doc = {
        "course_id": cid,
        "user_id": uid,
        "rating": score,
        "review": review.strip() if review else None,
        "user_name": user_name or "Student",
        "user_type": user_type or "learner",
        "updated_at": now,
    }
    course_ratings_col().update_one(
        {"course_id": cid, "user_id": uid},
        {"$set": doc, "$setOnInsert": {"_id": new_object_id(), "created_at": now}},
        upsert=True
    )
    # Recalculate summary and update course
    summary = get_course_rating_summary(str(course_id))
    courses_col().update_one(
        {"_id": cid},
        {"$set": {"avg_rating": summary["avg_rating"], "rating_count": summary["rating_count"]}}
    )
    return find_user_course_rating(course_id, user_id)

def find_user_course_rating(course_id, user_id):
    try:
        return course_ratings_col().find_one({
            "course_id": ObjectId(str(course_id)),
            "user_id": ObjectId(str(user_id))
        })
    except Exception:
        return None

def list_course_ratings(course_id, limit: int = 50) -> list[dict]:
    try:
        return list(course_ratings_col().find({"course_id": ObjectId(str(course_id))}).sort("created_at", -1).limit(limit))
    except Exception:
        return []

def get_course_rating_summary(course_id) -> dict:
    try:
        cid = ObjectId(str(course_id))
        ratings = list(course_ratings_col().find({"course_id": cid}))
        count = len(ratings)
        if count == 0:
            return {
                "avg_rating": None,
                "rating_count": 0,
                "distribution": {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
            }
        dist = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
        total_score = 0
        for r in ratings:
            score = int(r.get("rating", 5))
            dist[score] = dist.get(score, 0) + 1
            total_score += score
        avg = round(total_score / count, 1)
        return {
            "avg_rating": avg,
            "rating_count": count,
            "distribution": dist
        }
    except Exception:
        return {
            "avg_rating": None,
            "rating_count": 0,
            "distribution": {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
        }

