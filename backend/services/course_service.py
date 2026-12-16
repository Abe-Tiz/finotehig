"""Course service — SRS §3.18 (FR-146 → FR-148)."""
from bson import ObjectId
from core.audit import write_audit
from core.collections import Collections
from core.database import get_collection
from core.exceptions import (
    ConflictError,
    DuplicateError,
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from models.course import *
import models.user as user_model
import models.lawyer_profile as lawyer_profile_model

def _assert_instructor(course: dict, actor_id: str, roles: list[str]):
    if "admin" in roles: return
    if str(course.get("instructor_id")) == str(actor_id): return
    raise PermissionDeniedError("Only the instructor or admin can manage this course.")

def _serialize_course(course: dict) -> dict:
    if not course: return None
    c = dict(course)
    c["_id"] = str(c["_id"])
    if "instructor_id" in c: c["instructor_id"] = str(c["instructor_id"])
    return c

def _serialize_module(m: dict) -> dict:
    if not m: return None
    doc = dict(m)
    doc["_id"] = str(doc["_id"])
    if "course_id" in doc: doc["course_id"] = str(doc["course_id"])
    return doc

def _serialize_lesson(l: dict) -> dict:
    if not l: return None
    doc = dict(l)
    doc["_id"] = str(doc["_id"])
    if "module_id" in doc: doc["module_id"] = str(doc["module_id"])
    if "content_type" not in doc:
        doc["content_type"] = doc.get("lesson_type", "video")
    if "lesson_type" not in doc:
        doc["lesson_type"] = doc.get("content_type", "video")
    return doc

def _serialize_quiz(q: dict, strip_answers: bool = False) -> dict:
    if not q: return None
    doc = dict(q)
    doc["_id"] = str(doc["_id"])
    doc["id"] = doc["_id"]
    if "module_id" in doc: doc["module_id"] = str(doc["module_id"])
    questions = doc.get("questions", [])
    doc["question_count"] = len(questions)
    if strip_answers and "questions" in doc:
        doc["questions"] = [
            {"question": item.get("question"), "options": item.get("options", [])}
            for item in questions
        ]
    return doc

def _serialize_rating(r: dict) -> dict:
    if not r: return None
    doc = dict(r)
    doc["_id"] = str(doc["_id"])
    doc["id"] = doc["_id"]
    if "course_id" in doc: doc["course_id"] = str(doc["course_id"])
    if "user_id" in doc: doc["user_id"] = str(doc["user_id"])
    return doc

def _build_headline(profile: dict | None, user: dict | None) -> str:
    """Human readable instructor subtitle, derived from real profile data."""
    if profile:
        years = profile.get("years_of_experience")
        association = profile.get("bar_association")
        if association and years:
            return f"{association} · {years} years of practice"
        if association:
            return association
        if years:
            return f"{years} years of legal practice"
    if (user or {}).get("user_type") == "lawyer":
        return "Licensed Legal Practitioner"
    return "Course Instructor"

def _serialize_instructor(instructor_id) -> dict | None:
    """Public instructor profile attached to a course (no PII)."""
    if not instructor_id:
        return None
    try:
        user = user_model.find_by_id(str(instructor_id))
    except Exception:
        user = None
    if not user:
        return None

    try:
        profile = lawyer_profile_model.find_profile_by_user(str(instructor_id))
    except Exception:
        profile = None
    profile = profile or {}

    specialties = profile.get("specialties") or []
    if not isinstance(specialties, list):
        specialties = []

    return {
        "id": str(user["_id"]),
        "name": user.get("full_name") or user.get("display_name") or "Instructor",
        "display_name": user.get("display_name"),
        "photo_url": user.get("profile_photo_url"),
        "headline": _build_headline(profile, user),
        "bio": profile.get("bio"),
        "specialties": specialties,
        "years_of_experience": profile.get("years_of_experience"),
        "bar_association": profile.get("bar_association"),
        "rating_avg": profile.get("rating_avg"),
        "rating_count": profile.get("rating_count") or 0,
        "verification_status": profile.get("verification_status"),
        "is_verified": profile.get("verification_status") == "verified",
        "user_type": user.get("user_type"),
    }

def browse_courses(
    *, audience=None, language=None, difficulty=None, tags=None,
    is_cle_accredited=None, search=None, mine=False, user_id=None, limit=None
) -> list[dict]:
    if mine:
        if not user_id: 
            raise ValidationError("Auth required for 'mine'.")
        courses = list_courses(
            instructor_id=user_id, audience=audience, language=language,
            difficulty=difficulty, tags=tags, is_cle_accredited=is_cle_accredited,
            search=search
        )
    else:
        courses = list_courses(
            status="published", audience=audience, language=language,
            difficulty=difficulty, tags=tags, is_cle_accredited=is_cle_accredited,
            search=search
        )
    if limit:
        courses = courses[: int(limit)]

    serialized = []
    for c in courses:
        doc = _serialize_course(c)
        doc["instructor"] = _serialize_instructor(c.get("instructor_id"))
        serialized.append(doc)
    return serialized

def course_detail(*, course_id: str, user_id: str = None, roles: list = None) -> dict:
    course = find_course(course_id)
    if not course: raise NotFoundError("Course not found.")

    is_owner = user_id and str(course.get("instructor_id")) == str(user_id)
    is_admin = roles and "admin" in roles
    if course["status"] != "published" and not (is_owner or is_admin):
        raise NotFoundError("Course not found.")

    modules = list_modules(course_id)
    for m in modules:
        mid = str(m["_id"])
        m["_id"] = mid
        m["course_id"] = str(m["course_id"])
        lessons = list_lessons(mid)
        m["lessons"] = [_serialize_lesson(l) for l in lessons]
        quiz = find_quiz_by_module(mid)
        if quiz:
            m["quiz"] = _serialize_quiz(quiz, strip_answers=not (is_owner or is_admin))
        else:
            m["quiz"] = None

    enrollment = None
    user_rating = None
    can_rate = False
    rate_block_reason = "Enroll in this course to track your progress."
    if user_id:
        enr = find_enrollment(course_id, user_id)
        if enr:
            is_completed = (
                enr.get("status") == "completed"
                or (enr.get("progress_percent") or 0) >= 100
            ) and enr.get("status") != "dropped"
            can_rate = bool(is_completed)
            rate_block_reason = (
                None if is_completed
                else "Complete the course to rate and review it."
            )
            enrollment = {
                "_id": str(enr["_id"]),
                "status": enr.get("status", "enrolled"),
                "progress_percent": enr.get("progress_percent", 0),
                "completed_lesson_ids": [str(lid) for lid in list_completed_lesson_ids(str(enr["_id"]))],
                "can_rate": can_rate,
            }
        ur = find_user_course_rating(course_id, user_id)
        if ur:
            user_rating = _serialize_rating(ur)

    rating_summary = get_course_rating_summary(course_id)
    recent_ratings = [_serialize_rating(r) for r in list_course_ratings(course_id, limit=20)]

    return {
        "course": _serialize_course(course),
        "instructor": _serialize_instructor(course.get("instructor_id")),
        "modules": modules,
        "enrollment": enrollment,
        "can_rate": can_rate,
        "rate_block_reason": rate_block_reason,
        "rating_summary": rating_summary,
        "user_rating": user_rating,
        "recent_ratings": recent_ratings,
    }

def create_new_course(*, instructor_id: str, data: dict) -> dict:
    course = create_course(instructor_id=instructor_id, **data)
    write_audit(
        module="course", action="created", entity_type="course",
        entity_id=course["_id"], after_state={"title": course["title"]},
        actor_id=ObjectId(str(instructor_id))
    )
    return _serialize_course(course)

def edit_course(*, course_id: str, updates: dict, actor_id: str, roles: list) -> dict:
    course = find_course(course_id)
    if not course: raise NotFoundError("Course not found.")
    _assert_instructor(course, actor_id, roles)
    updated = update_course(course_id, updates)
    write_audit(
        module="course", action="updated", entity_type="course",
        entity_id=course["_id"], before_state=course, after_state=updates,
        actor_id=ObjectId(str(actor_id))
    )
    return _serialize_course(updated)

def publish_course(*, course_id: str, actor_id: str, roles: list) -> dict:
    course = find_course(course_id)
    if not course: raise NotFoundError("Course not found.")
    _assert_instructor(course, actor_id, roles)

    modules = list_modules(course_id)
    if not modules:
        raise ValidationError("Cannot publish course without modules.", status_code=422)

    set_course_status(course_id, "published")
    updated = find_course(course_id)
    write_audit(
        module="course", action="published", entity_type="course",
        entity_id=course["_id"], actor_id=ObjectId(str(actor_id))
    )
    return _serialize_course(updated)

def archive_course(*, course_id: str, actor_id: str, roles: list) -> dict:
    course = find_course(course_id)
    if not course: raise NotFoundError("Course not found.")
    _assert_instructor(course, actor_id, roles)

    set_course_status(course_id, "archived")
    updated = find_course(course_id)
    write_audit(
        module="course", action="archived", entity_type="course",
        entity_id=course["_id"], actor_id=ObjectId(str(actor_id))
    )
    return _serialize_course(updated)

def add_module(*, course_id: str, actor_id: str, roles: list, data: dict = None, **kwargs) -> dict:
    course = find_course(course_id)
    if not course: raise NotFoundError("Course not found.")
    _assert_instructor(course, actor_id, roles)

    payload = dict(data) if data is not None else kwargs
    mod = create_module(course_id=course_id, **payload)
    write_audit(
        module="course", action="module_added", entity_type="module",
        entity_id=mod["_id"], actor_id=ObjectId(str(actor_id))
    )
    return _serialize_module(mod)

def edit_module(*, module_id: str, updates: dict, actor_id: str, roles: list) -> dict:
    mod = find_module(module_id)
    if not mod: raise NotFoundError("Module not found.")
    course = find_course(str(mod["course_id"]))
    _assert_instructor(course, actor_id, roles)

    updated = update_module(module_id, updates)
    write_audit(
        module="course", action="module_updated", entity_type="module",
        entity_id=mod["_id"], actor_id=ObjectId(str(actor_id))
    )
    return _serialize_module(updated)

def remove_module(*, module_id: str, actor_id: str, roles: list):
    mod = find_module(module_id)
    if not mod: raise NotFoundError("Module not found.")
    course = find_course(str(mod["course_id"]))
    _assert_instructor(course, actor_id, roles)

    delete_module(module_id)
    write_audit(
        module="course", action="module_deleted", entity_type="module",
        entity_id=ObjectId(str(module_id)), actor_id=ObjectId(str(actor_id))
    )

def add_lesson(*, module_id: str, data: dict, actor_id: str, roles: list) -> dict:
    mod = find_module(module_id)
    if not mod: raise NotFoundError("Module not found.")
    course = find_course(str(mod["course_id"]))
    _assert_instructor(course, actor_id, roles)

    lesson = create_lesson(module_id=module_id, **data)
    write_audit(
        module="course", action="lesson_added", entity_type="lesson",
        entity_id=lesson["_id"], actor_id=ObjectId(str(actor_id))
    )
    return _serialize_lesson(lesson)

def edit_lesson(*, lesson_id: str, updates: dict, actor_id: str, roles: list) -> dict:
    lesson = find_lesson(lesson_id)
    if not lesson: raise NotFoundError("Lesson not found.")
    mod = find_module(str(lesson["module_id"]))
    course = find_course(str(mod["course_id"]))
    _assert_instructor(course, actor_id, roles)

    updated = update_lesson(lesson_id, updates)
    write_audit(
        module="course", action="lesson_updated", entity_type="lesson",
        entity_id=lesson["_id"], actor_id=ObjectId(str(actor_id))
    )
    return _serialize_lesson(updated)

def remove_lesson(*, lesson_id: str, actor_id: str, roles: list):
    lesson = find_lesson(lesson_id)
    if not lesson: raise NotFoundError("Lesson not found.")
    mod = find_module(str(lesson["module_id"]))
    course = find_course(str(mod["course_id"]))
    _assert_instructor(course, actor_id, roles)

    delete_lesson(lesson_id)
    write_audit(
        module="course", action="lesson_deleted", entity_type="lesson",
        entity_id=ObjectId(str(lesson_id)), actor_id=ObjectId(str(actor_id))
    )

def add_quiz(*, module_id: str, data: dict, actor_id: str, roles: list) -> dict:
    mod = find_module(module_id)
    if not mod: raise NotFoundError("Module not found.")
    course = find_course(str(mod["course_id"]))
    _assert_instructor(course, actor_id, roles)

    quiz = create_quiz(module_id=module_id, **data)
    write_audit(
        module="course", action="quiz_added", entity_type="quiz",
        entity_id=quiz["_id"], actor_id=ObjectId(str(actor_id))
    )
    return _serialize_quiz(quiz)

def update_module_quiz(*, module_id: str, updates: dict, actor_id: str, roles: list) -> dict:
    mod = find_module(module_id)
    if not mod: raise NotFoundError("Module not found.")
    course = find_course(str(mod["course_id"]))
    _assert_instructor(course, actor_id, roles)

    quiz = find_quiz_by_module(module_id)
    if not quiz: raise NotFoundError("Quiz not found.")

    updated = update_quiz(str(quiz["_id"]), updates)
    write_audit(
        module="course", action="quiz_updated", entity_type="quiz",
        entity_id=quiz["_id"], actor_id=ObjectId(str(actor_id))
    )
    return _serialize_quiz(updated)

def get_quiz_for_enrolled_user(*, module_id: str, user_id: str, roles: list = None) -> dict:
    mod = find_module(module_id)
    if not mod: raise NotFoundError("Module not found.")
    quiz = find_quiz_by_module(module_id)
    if not quiz: raise NotFoundError("Quiz not found.")

    course = find_course(str(mod["course_id"]))
    is_owner = user_id and course and str(course.get("instructor_id")) == str(user_id)
    is_admin = roles and "admin" in roles
    strip = not (is_owner or is_admin)

    return _serialize_quiz(quiz, strip_answers=strip)

def _recalculate_progress_and_check_completion(*, course_id: str, enrollment: dict, user_id: str) -> dict:
    enr_id = str(enrollment["_id"])
    modules = list_modules(course_id)
    
    all_lessons = []
    quizzes_to_pass = []
    for m in modules:
        mid = str(m["_id"])
        all_lessons.extend(list_lessons(mid))
        q = find_quiz_by_module(mid)
        if q: quizzes_to_pass.append(mid)

    total_lessons = max(len(all_lessons), 1)
    completed_lessons = count_completed_lessons(enr_id)

    raw_progress = int((completed_lessons / total_lessons) * 100)

    # Check whether all quizzes in this course are passed
    all_quizzes_passed = True
    for mid in quizzes_to_pass:
        if not has_user_passed_quiz(module_id=mid, user_id=user_id):
            all_quizzes_passed = False
            break

    # If quizzes exist and not all are passed, cap progress below 100
    if quizzes_to_pass and not all_quizzes_passed:
        progress = min(raw_progress, 99)
    else:
        progress = min(raw_progress, 100)

    is_complete = (completed_lessons >= len(all_lessons)) and all_quizzes_passed
    if is_complete:
        progress = 100

    updated = update_progress(enrollment_id=enr_id, progress_percent=progress, lessons_completed=completed_lessons)

    if is_complete:
        enrollments_col().update_one({"_id": ObjectId(enr_id)}, {"$set": {"status": "completed"}})
        updated["status"] = "completed"

        # Issue Certificate
        course = find_course(course_id)
        cle_hours = course.get("cle_credit_hours", 0) if course and course.get("is_cle_accredited") else 0
        create_certificate(course_id=course_id, user_id=user_id, cle_credit_hours=cle_hours)

        courses_col().update_one({"_id": ObjectId(str(course_id))}, {"$inc": {"completion_count": 1}})

    return updated

def submit_quiz(*, module_id: str, user_id: str, answers: list[int]) -> dict:
    quiz = find_quiz_by_module(module_id)
    if not quiz: raise NotFoundError("Quiz not found.")

    questions = quiz.get("questions", [])
    total_q = max(len(questions), 1)
    correct_count = 0
    detail = []

    for i, q in enumerate(questions):
        is_corr = (i < len(answers)) and (answers[i] == q.get("correct_index"))
        if is_corr: correct_count += 1
        detail.append({"question_index": i, "correct": is_corr})

    score = int(round((correct_count / total_q) * 100))
    passing_score = quiz.get("passing_score", 70)
    passed = score >= passing_score

    create_quiz_attempt(
        quiz_id=str(quiz["_id"]),
        module_id=module_id,
        user_id=user_id,
        score=score,
        passed=passed,
        answers=answers,
        detail=detail
    )

    # If passed, recalculate progress for enrollment
    mod = find_module(module_id)
    if mod and mod.get("course_id"):
        cid = str(mod["course_id"])
        enr = find_enrollment(cid, user_id)
        if enr:
            _recalculate_progress_and_check_completion(course_id=cid, enrollment=enr, user_id=user_id)

    return {
        "score": score,
        "passed": passed,
        "passing_score": passing_score,
        "correct_answers": correct_count,
        "total_questions": len(questions),
        "detail": detail
    }

def quiz_history(*, module_id: str, user_id: str) -> dict:
    attempts = list_quiz_attempts(module_id=module_id, user_id=user_id)
    serialized = []
    for a in attempts:
        doc = dict(a)
        doc["_id"] = str(doc["_id"])
        doc["quiz_id"] = str(doc["quiz_id"])
        doc["module_id"] = str(doc["module_id"])
        doc["user_id"] = str(doc["user_id"])
        serialized.append(doc)

    best_score = max([a.get("score", 0) for a in attempts], default=0)
    has_passed = any([a.get("passed", False) for a in attempts])

    return {
        "attempts": serialized,
        "best_score": best_score,
        "has_passed": has_passed
    }

def enroll_in_course(*, course_id: str, user_id: str) -> dict:
    course = find_course(course_id)
    if not course: raise NotFoundError("Course not found.")
    if course["status"] != "published": raise ValidationError("Course is not open.")

    existing = find_enrollment(course_id, user_id)
    enr = enroll_student(course_id=course_id, user_id=user_id)
    if not existing:
        courses_col().update_one({"_id": ObjectId(str(course_id))}, {"$inc": {"enrollment_count": 1}})

    write_audit(
        module="course", action="enrolled", entity_type="course",
        entity_id=course["_id"], actor_id=ObjectId(str(user_id))
    )
    return {
        "enrollment": {
            "_id": str(enr["_id"]),
            "course_id": str(enr["course_id"]),
            "user_id": str(enr["user_id"]),
            "status": enr.get("status", "enrolled"),
            "progress_percent": enr.get("progress_percent", 0),
        }
    }

def drop_course(*, course_id: str, user_id: str) -> dict:
    enr = find_enrollment(course_id, user_id)
    if not enr: raise NotFoundError("Enrollment not found.")
    enrollments_col().update_one({"_id": enr["_id"]}, {"$set": {"status": "dropped"}})
    return {"message": "Course dropped successfully."}

def complete_lesson(*, course_id: str, lesson_id: str, user_id: str) -> dict:
    enr = find_enrollment(course_id, user_id)
    if not enr: raise ValidationError("Not enrolled.")

    mark_lesson_complete(enrollment_id=str(enr["_id"]), lesson_id=lesson_id)
    updated = _recalculate_progress_and_check_completion(course_id=course_id, enrollment=enr, user_id=user_id)

    write_audit(
        module="course", action="lesson_completed", entity_type="course",
        entity_id=ObjectId(str(course_id)), actor_id=ObjectId(str(user_id))
    )
    return {
        "_id": str(updated["_id"]),
        "status": updated.get("status"),
        "progress_percent": updated.get("progress_percent", 0),
        "lessons_completed": updated.get("lessons_completed", 0),
    }

def my_enrollments(*, user_id: str) -> list[dict]:
    items = list_enrollments(user_id)
    res = []
    for it in items:
        cid = str(it["course_id"])
        c = find_course(cid)
        res.append({
            "_id": str(it["_id"]),
            "course_id": cid,
            "user_id": str(it["user_id"]),
            "status": it.get("status", "enrolled"),
            "progress_percent": it.get("progress_percent", 0),
            "lessons_completed": it.get("lessons_completed", 0),
            "enrolled_at": it.get("enrolled_at"),
            "last_activity_at": it.get("last_activity_at"),
            "course": {
                "id": cid,
                "title": c.get("title") if c else "Unknown Course",
                "cover_image_url": c.get("cover_image_url") if c else None,
                "is_cle_accredited": c.get("is_cle_accredited", False) if c else False,
                "cle_credit_hours": c.get("cle_credit_hours", 0) if c else 0,
                "difficulty": c.get("difficulty") or c.get("difficulty_level") or "beginner",
            } if c else None
        })
    return res

def my_certificates(*, user_id: str) -> list[dict]:
    certs = list_user_certificates(user_id)
    res = []
    for c in certs:
        cid = str(c["course_id"])
        course = find_course(cid)
        code = c.get("verification_code") or c.get("certificate_code")
        res.append({
            "_id": str(c["_id"]),
            "certificate_code": code,
            "verification_code": code,
            "course_id": cid,
            "user_id": str(c["user_id"]),
            "cle_credit_hours": c.get("cle_credit_hours", 0),
            "issued_at": c.get("issued_at"),
            "course": {
                "id": cid,
                "title": course.get("title") if course else "Unknown Course",
                "cover_image_url": course.get("cover_image_url") if course else None,
                "is_cle_accredited": course.get("is_cle_accredited", False) if course else False,
                "cle_credit_hours": course.get("cle_credit_hours", 0) if course else 0,
            } if course else None,
        })
    return res

def verify_certificate(verification_code: str) -> dict:
    cert = find_certificate_by_code(verification_code)
    if not cert:
        raise NotFoundError("Certificate not found.")

    course = find_course(str(cert["course_id"]))
    user = get_collection(Collections.USERS).find_one({"_id": ObjectId(str(cert["user_id"]))})

    holder_name = "Learner"
    holder_email = None
    if user:
        holder_name = user.get("full_name") or user.get("display_name") or user.get("email") or "Learner"
        holder_email = user.get("email")

    code = cert.get("verification_code") or cert.get("certificate_code")
    return {
        "valid": True,
        "certificate_code": code,
        "verification_code": code,
        "course": {
            "id": str(course["_id"]) if course else str(cert["course_id"]),
            "title": course.get("title") if course else "Legal Practice Course",
            "description": course.get("description") if course else "",
        },
        "holder": {
            "id": str(cert["user_id"]),
            "name": holder_name,
            "email": holder_email,
        },
        "issued_at": cert.get("issued_at"),
        "cle_credit_hours": cert.get("cle_credit_hours", 0),
    }

def instructor_analytics(*, course_id: str, actor_id: str, roles: list) -> dict:
    course = find_course(course_id)
    if not course: raise NotFoundError("Course not found.")
    _assert_instructor(course, actor_id, roles)

    cid = ObjectId(str(course_id))
    total_enrollments = enrollments_col().count_documents({"course_id": cid})
    completed = enrollments_col().count_documents({"course_id": cid, "status": "completed"})
    in_progress = enrollments_col().count_documents({"course_id": cid, "status": "in_progress"})
    completion_rate = round((completed / max(total_enrollments, 1)) * 100, 1)

    return {
        "total_enrollments": total_enrollments,
        "completed": completed,
        "in_progress": in_progress,
        "completion_rate": completion_rate,
        "avg_rating": course.get("avg_rating"),
        "rating_count": course.get("rating_count", 0),
    }

def rate_course(*, course_id: str, user_id: str, rating: int, review: str = None) -> dict:
    course = find_course(course_id)
    if not course: raise NotFoundError("Course not found.")
    
    enr = find_enrollment(course_id, user_id)
    if not enr or enr.get("status") == "dropped":
        raise ValidationError("You must be enrolled in this course to leave a rating and review.")

    is_completed = (
        enr.get("status") == "completed" or (enr.get("progress_percent") or 0) >= 100
    )
    if not is_completed:
        raise ValidationError(
            "Only learners who have completed this course can rate and review it.",
            status_code=422,
        )

    user = get_collection(Collections.USERS).find_one({"_id": ObjectId(str(user_id))})
    user_name = "Student"
    user_type = "learner"
    if user:
        user_name = user.get("full_name") or user.get("display_name") or user.get("email") or "Student"
        user_type = user.get("user_type", "learner")

    saved = create_or_update_course_rating(
        course_id=course_id,
        user_id=user_id,
        rating=rating,
        review=review,
        user_name=user_name,
        user_type=user_type,
    )
    write_audit(
        module="course", action="rated", entity_type="course",
        entity_id=course["_id"], actor_id=ObjectId(str(user_id)),
        after_state={"rating": rating, "review": review}
    )
    return {
        "rating": _serialize_rating(saved),
        "summary": get_course_rating_summary(course_id)
    }

def get_course_reviews(*, course_id: str) -> dict:
    course = find_course(course_id)
    if not course: raise NotFoundError("Course not found.")
    ratings = list_course_ratings(course_id)
    return {
        "ratings": [_serialize_rating(r) for r in ratings],
        "summary": get_course_rating_summary(course_id)
    }
