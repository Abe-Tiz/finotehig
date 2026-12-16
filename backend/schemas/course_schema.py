"""Marshmallow schemas for Courses."""
from marshmallow import Schema, fields, validate, EXCLUDE, pre_load

# ==================================================================
# COURSE
# ==================================================================
class CourseCreateSchema(Schema):
    class Meta: unknown = EXCLUDE
    title = fields.Str(required=True, validate=validate.Length(min=3, max=200))
    title_am = fields.Str(allow_none=True)
    summary = fields.Str(allow_none=True, validate=validate.Length(max=500))
    summary_am = fields.Str(allow_none=True, validate=validate.Length(max=500))
    description = fields.Str(allow_none=True)
    description_am = fields.Str(allow_none=True)
    target_audience = fields.Str(load_default="both", validate=validate.OneOf(["lawyer", "customer", "both"]))
    is_cle_accredited = fields.Bool(load_default=False)
    cle_credit_hours = fields.Float(allow_none=True, validate=validate.Range(min=0))
    price_minor = fields.Int(load_default=0, validate=validate.Range(min=0))
    is_free = fields.Bool(load_default=True)
    difficulty = fields.Str(load_default="beginner", validate=validate.OneOf(["beginner", "intermediate", "advanced"]))
    language = fields.Str(load_default="en")
    cover_image_url = fields.Str(allow_none=True)
    tags = fields.List(fields.Str(), load_default=list)
    prerequisites = fields.List(fields.Str(), load_default=list)
    learning_outcomes = fields.List(fields.Str(), load_default=list)
    estimated_duration_minutes = fields.Int(allow_none=True)

    @pre_load
    def sanitize(self, data, **kwargs):
        if not isinstance(data, dict): return data
        d = dict(data)
        for k in ["title_am", "summary", "summary_am", "description", "description_am", "cover_image_url"]:
            if k in d and d[k] == "": d[k] = None
        for k in ["cle_credit_hours", "price_minor", "estimated_duration_minutes"]:
            if k in d and d[k] == "": d[k] = None if k != "price_minor" else 0
        if d.get("target_audience") == "": d["target_audience"] = "both"
        if d.get("difficulty") == "": d["difficulty"] = "beginner"
        return d

class CourseUpdateSchema(Schema):
    class Meta: unknown = EXCLUDE
    title = fields.Str(validate=validate.Length(min=3, max=200))
    title_am = fields.Str(allow_none=True)
    summary = fields.Str(allow_none=True, validate=validate.Length(max=500))
    summary_am = fields.Str(allow_none=True, validate=validate.Length(max=500))
    description = fields.Str(allow_none=True)
    description_am = fields.Str(allow_none=True)
    target_audience = fields.Str(validate=validate.OneOf(["lawyer", "customer", "both"]))
    is_cle_accredited = fields.Bool()
    cle_credit_hours = fields.Float(allow_none=True)
    price_minor = fields.Int(validate=validate.Range(min=0))
    is_free = fields.Bool()
    difficulty = fields.Str(validate=validate.OneOf(["beginner", "intermediate", "advanced"]))
    language = fields.Str()
    cover_image_url = fields.Str(allow_none=True)
    tags = fields.List(fields.Str())
    prerequisites = fields.List(fields.Str())
    learning_outcomes = fields.List(fields.Str())
    estimated_duration_minutes = fields.Int(allow_none=True)

    @pre_load
    def sanitize(self, data, **kwargs):
        if not isinstance(data, dict): return data
        d = dict(data)
        for k in ["title_am", "summary", "summary_am", "description", "description_am", "cover_image_url"]:
            if k in d and d[k] == "": d[k] = None
        for k in ["cle_credit_hours", "price_minor", "estimated_duration_minutes"]:
            if k in d and d[k] == "": d[k] = None if k != "price_minor" else 0
        return d


# ==================================================================
# MODULES
# ==================================================================
class ModuleCreateSchema(Schema):
    class Meta: unknown = EXCLUDE
    title = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    title_am = fields.Str(allow_none=True)
    description = fields.Str(allow_none=True)
    order_index = fields.Int(load_default=0, validate=validate.Range(min=0))

    @pre_load
    def sanitize(self, data, **kwargs):
        if not isinstance(data, dict): return data
        d = dict(data)
        if d.get("title_am") == "": d["title_am"] = None
        if d.get("description") == "": d["description"] = None
        if d.get("order_index") == "": d["order_index"] = 0
        return d

class ModuleUpdateSchema(Schema):
    class Meta: unknown = EXCLUDE
    title = fields.Str(validate=validate.Length(min=2, max=200))
    title_am = fields.Str(allow_none=True)
    description = fields.Str(allow_none=True)
    order_index = fields.Int(validate=validate.Range(min=0))

    @pre_load
    def sanitize(self, data, **kwargs):
        if not isinstance(data, dict): return data
        d = dict(data)
        if d.get("title_am") == "": d["title_am"] = None
        if d.get("description") == "": d["description"] = None
        return d


# ==================================================================
# LESSONS
# ==================================================================
class LessonCreateSchema(Schema):
    class Meta: unknown = EXCLUDE
    title = fields.Str(required=True, validate=validate.Length(min=1, max=200))
    title_am = fields.Str(allow_none=True)
    description = fields.Str(allow_none=True)
    lesson_type = fields.Str(validate=validate.OneOf(["video", "text", "pdf"]))
    content_type = fields.Str(validate=validate.OneOf(["video", "text", "pdf"]))
    video_url = fields.Str(allow_none=True)
    pdf_url = fields.Str(allow_none=True)
    content_url = fields.Str(allow_none=True)
    content = fields.Str(allow_none=True)
    text_content = fields.Str(allow_none=True)
    duration_seconds = fields.Int(allow_none=True, validate=validate.Range(min=0))
    is_preview = fields.Bool(load_default=False)
    order_index = fields.Int(load_default=0, validate=validate.Range(min=0))

    @pre_load
    def normalize_fields(self, data, **kwargs):
        if not isinstance(data, dict): return data
        d = dict(data)
        if "content_type" in d and "lesson_type" not in d:
            d["lesson_type"] = d["content_type"]
        elif "lesson_type" in d and "content_type" not in d:
            d["content_type"] = d["lesson_type"]
        elif "lesson_type" not in d and "content_type" not in d:
            d["lesson_type"] = "video"
            d["content_type"] = "video"

        if "content_url" in d:
            if d.get("lesson_type") == "video" and not d.get("video_url"):
                d["video_url"] = d["content_url"]
            elif d.get("lesson_type") == "pdf" and not d.get("pdf_url"):
                d["pdf_url"] = d["content_url"]
        if "video_url" in d and not d.get("content_url"):
            d["content_url"] = d["video_url"]
        if "pdf_url" in d and not d.get("content_url"):
            d["content_url"] = d["pdf_url"]

        if "text_content" in d and not d.get("content"):
            d["content"] = d["text_content"]
        elif "content" in d and not d.get("text_content"):
            d["text_content"] = d["content"]

        for k in ["title_am", "description", "video_url", "pdf_url", "content_url", "content", "text_content"]:
            if k in d and d[k] == "": d[k] = None
        if d.get("duration_seconds") == "": d["duration_seconds"] = None
        return d

class LessonUpdateSchema(Schema):
    class Meta: unknown = EXCLUDE
    title = fields.Str(validate=validate.Length(min=1, max=200))
    title_am = fields.Str(allow_none=True)
    description = fields.Str(allow_none=True)
    lesson_type = fields.Str(validate=validate.OneOf(["video", "text", "pdf"]))
    content_type = fields.Str(validate=validate.OneOf(["video", "text", "pdf"]))
    video_url = fields.Str(allow_none=True)
    pdf_url = fields.Str(allow_none=True)
    content_url = fields.Str(allow_none=True)
    content = fields.Str(allow_none=True)
    text_content = fields.Str(allow_none=True)
    duration_seconds = fields.Int(allow_none=True, validate=validate.Range(min=0))
    is_preview = fields.Bool()
    order_index = fields.Int(validate=validate.Range(min=0))

    @pre_load
    def normalize_fields(self, data, **kwargs):
        if not isinstance(data, dict): return data
        d = dict(data)
        if "content_type" in d and "lesson_type" not in d:
            d["lesson_type"] = d["content_type"]
        elif "lesson_type" in d and "content_type" not in d:
            d["content_type"] = d["lesson_type"]

        if "content_url" in d:
            if d.get("lesson_type") == "video" and not d.get("video_url"):
                d["video_url"] = d["content_url"]
            elif d.get("lesson_type") == "pdf" and not d.get("pdf_url"):
                d["pdf_url"] = d["content_url"]

        if "text_content" in d and not d.get("content"):
            d["content"] = d["text_content"]
        elif "content" in d and not d.get("text_content"):
            d["text_content"] = d["content"]

        for k in ["title_am", "description", "video_url", "pdf_url", "content_url", "content", "text_content"]:
            if k in d and d[k] == "": d[k] = None
        if d.get("duration_seconds") == "": d["duration_seconds"] = None
        return d


# ==================================================================
# QUIZZES
# ==================================================================
class QuizQuestionSchema(Schema):
    class Meta: unknown = EXCLUDE
    question = fields.Str(required=True, validate=validate.Length(min=3))
    options = fields.List(fields.Str(), required=True, validate=validate.Length(min=2, max=10))
    correct_index = fields.Int(required=True, validate=validate.Range(min=0))

class QuizCreateSchema(Schema):
    class Meta: unknown = EXCLUDE
    title = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    questions = fields.List(fields.Nested(QuizQuestionSchema), required=True, validate=validate.Length(min=1))
    passing_score = fields.Int(load_default=70, validate=validate.Range(min=0, max=100))
    time_limit_minutes = fields.Int(allow_none=True)
    max_attempts = fields.Int(load_default=0)
    shuffle_questions = fields.Bool(load_default=False)

class QuizSubmitSchema(Schema):
    class Meta: unknown = EXCLUDE
    answers = fields.List(fields.Int(), required=True)


# ==================================================================
# RATINGS & REVIEWS
# ==================================================================
class CourseRatingSchema(Schema):
    class Meta: unknown = EXCLUDE
    rating = fields.Int(required=True, validate=validate.Range(min=1, max=5))
    review = fields.Str(allow_none=True, validate=validate.Length(max=2000))

    @pre_load
    def sanitize(self, data, **kwargs):
        if not isinstance(data, dict): return data
        d = dict(data)
        if d.get("review") == "": d["review"] = None
        return d

