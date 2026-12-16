"""Course routes — SRS §3.18 (FR-146 → FR-148)."""

from flask import Blueprint, g, request

from core.exceptions import ValidationError
from core.permissions import require_authentication, require_permission
from core.response import created, success
from schemas.course_schema import (
    CourseCreateSchema, CourseUpdateSchema,
    LessonCreateSchema, LessonUpdateSchema,
    ModuleCreateSchema, ModuleUpdateSchema,
    QuizCreateSchema, QuizSubmitSchema,
    CourseRatingSchema,
)
from services import course_service

bp = Blueprint("courses", __name__)


def _json() -> dict:
    b = request.get_json(silent=True)
    if not isinstance(b, dict):
        raise ValidationError("JSON body required.")
    return b


def _roles() -> list[str]:
    return g.current_user.get("roles", [])


# ==================================================================
# COURSES
# ==================================================================
@bp.get("")
def browse():
    user = getattr(g, "current_user", None)
    is_mine = request.args.get("mine") == "true"
    if is_mine:
        if not user:
            from core.exceptions import AuthenticationError
            raise AuthenticationError("Authentication required for 'mine'.")

    raw_limit = request.args.get("limit")
    try:
        limit = int(raw_limit) if raw_limit else None
    except (TypeError, ValueError):
        limit = None

    return success(course_service.browse_courses(
        audience=request.args.get("audience"),
        language=request.args.get("language"),
        difficulty=request.args.get("difficulty"),
        tags=request.args.getlist("tag") or None,
        is_cle_accredited=request.args.get("cle") == "true" if request.args.get("cle") else None,
        search=request.args.get("search"),
        mine=is_mine,
        user_id=user.get("id") if user else None,
        limit=limit,
    ))


@bp.post("")
@require_permission("course.create")
def create_course():
    data = CourseCreateSchema().load(_json())
    return created(course_service.create_new_course(
        instructor_id=g.current_user["id"], data=data,
    ))


@bp.get("/<course_id>")
def detail(course_id):
    user_id = g.current_user.get("id") if getattr(g, "current_user", None) else None
    return success(course_service.course_detail(course_id=course_id, user_id=user_id))


@bp.patch("/<course_id>")
@require_permission("course.update")
def edit_course(course_id):
    data = CourseUpdateSchema().load(_json(), partial=True)
    return success(course_service.edit_course(
        course_id=course_id, updates=data,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.post("/<course_id>/publish")
@require_permission("course.update")
def publish(course_id):
    return success(course_service.publish_course(
        course_id=course_id, actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.post("/<course_id>/archive")
@require_permission("course.update")
def archive(course_id):
    return success(course_service.archive_course(
        course_id=course_id, actor_id=g.current_user["id"], roles=_roles(),
    ))


# ==================================================================
# MODULES
# ==================================================================
@bp.post("/<course_id>/modules")
@require_permission("course.update")
def add_module(course_id):
    data = ModuleCreateSchema().load(_json())
    return created(course_service.add_module(
        course_id=course_id,
        data=data,
        actor_id=g.current_user["id"],
        roles=_roles(),
    ))


@bp.patch("/modules/<module_id>")
@require_permission("course.update")
def edit_module(module_id):
    data = ModuleUpdateSchema().load(_json(), partial=True)
    return success(course_service.edit_module(
        module_id=module_id, updates=data,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.delete("/modules/<module_id>")
@require_permission("course.update")
def delete_module(module_id):
    course_service.remove_module(
        module_id=module_id, actor_id=g.current_user["id"], roles=_roles(),
    )
    return success(message="Module deleted.")


# ==================================================================
# LESSONS
# ==================================================================
@bp.post("/modules/<module_id>/lessons")
@require_permission("course.update")
def add_lesson(module_id):
    data = LessonCreateSchema().load(_json())
    return created(course_service.add_lesson(
        module_id=module_id, data=data, actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.patch("/lessons/<lesson_id>")
@require_permission("course.update")
def edit_lesson(lesson_id):
    data = LessonUpdateSchema().load(_json(), partial=True)
    return success(course_service.edit_lesson(
        lesson_id=lesson_id, updates=data,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.delete("/lessons/<lesson_id>")
@require_permission("course.update")
def delete_lesson(lesson_id):
    course_service.remove_lesson(
        lesson_id=lesson_id, actor_id=g.current_user["id"], roles=_roles(),
    )
    return success(message="Lesson deleted.")


# ==================================================================
# QUIZZES
# ==================================================================
@bp.post("/modules/<module_id>/quiz")
@require_permission("course.update")
def add_quiz(module_id):
    data = QuizCreateSchema().load(_json())
    return created(course_service.add_quiz(
        module_id=module_id, data=data,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.patch("/modules/<module_id>/quiz")
@require_permission("course.update")
def update_quiz(module_id):
    data = QuizCreateSchema().load(_json(), partial=True)
    return success(course_service.update_module_quiz(
        module_id=module_id, updates=data,
        actor_id=g.current_user["id"], roles=_roles(),
    ))


@bp.get("/modules/<module_id>/quiz")
@require_authentication
def get_quiz(module_id):
    """Fetch quiz. Correct answers stripped for learners, visible for author/admin."""
    return success(course_service.get_quiz_for_enrolled_user(
        module_id=module_id, user_id=g.current_user["id"], roles=_roles(),
    ))


@bp.post("/modules/<module_id>/quiz/submit")
@require_authentication
def submit_quiz(module_id):
    data = QuizSubmitSchema().load(_json())
    return success(course_service.submit_quiz(
        module_id=module_id,
        user_id=g.current_user["id"],
        answers=data["answers"],
    ))


@bp.get("/modules/<module_id>/quiz/attempts")
@require_authentication
def quiz_attempts(module_id):
    return success(course_service.quiz_history(
        module_id=module_id, user_id=g.current_user["id"],
    ))


# ==================================================================
# ENROLLMENT
# ==================================================================
@bp.post("/<course_id>/enroll")
@require_permission("course.enroll")
def enroll(course_id):
    return created(course_service.enroll_in_course(
        course_id=course_id, user_id=g.current_user["id"],
    ))


@bp.post("/<course_id>/drop")
@require_authentication
def drop(course_id):
    return success(course_service.drop_course(
        course_id=course_id, user_id=g.current_user["id"],
    ))


@bp.post("/<course_id>/lessons/<lesson_id>/complete")
@require_authentication
def complete_lesson(course_id, lesson_id):
    return success(course_service.complete_lesson(
        course_id=course_id, lesson_id=lesson_id,
        user_id=g.current_user["id"],
    ))


# ==================================================================
# MY DATA
# ==================================================================
@bp.get("/enrollments/me")
@require_authentication
def my_enrollments():
    return success(course_service.my_enrollments(user_id=g.current_user["id"]))


@bp.get("/certificates/me")
@require_authentication
def my_certificates():
    return success(course_service.my_certificates(user_id=g.current_user["id"]))


@bp.get("/certificates/verify/<verification_code>")
def verify_certificate(verification_code):
    """Public verification endpoint — no auth needed."""
    return success(course_service.verify_certificate(verification_code))


# ==================================================================
# RATINGS & REVIEWS
# ==================================================================
@bp.post("/<course_id>/ratings")
@bp.post("/<course_id>/rate")
@require_authentication
def rate_course(course_id):
    data = CourseRatingSchema().load(_json())
    return created(course_service.rate_course(
        course_id=course_id,
        user_id=g.current_user["id"],
        rating=data["rating"],
        review=data.get("review"),
    ))


@bp.get("/<course_id>/ratings")
def get_ratings(course_id):
    """Publicly view ratings & reviews for a course."""
    return success(course_service.get_course_reviews(course_id=course_id))


# ==================================================================
# INSTRUCTOR ANALYTICS
# ==================================================================
@bp.get("/<course_id>/analytics")
@require_permission("course.update")
def analytics(course_id):
    return success(course_service.instructor_analytics(
        course_id=course_id, actor_id=g.current_user["id"], roles=_roles(),
    ))
