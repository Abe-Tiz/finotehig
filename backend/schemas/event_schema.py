from marshmallow import Schema, fields, validate

class EventCreateSchema(Schema):
    title = fields.Str(required=True, validate=validate.Length(min=3, max=200))
    description = fields.Str(allow_none=True)
    event_type = fields.Str(required=True, validate=validate.OneOf(["workshop", "webinar", "seminar", "networking"]))
    mode = fields.Str(required=True, validate=validate.OneOf(["virtual", "in_person", "hybrid"]))
    start_at = fields.DateTime(required=True)
    end_at = fields.DateTime(required=True)
    venue = fields.Dict(allow_none=True)
    meeting_link = fields.Str(allow_none=True)
    capacity = fields.Int(allow_none=True, validate=validate.Range(min=1))
    registration_deadline = fields.DateTime(allow_none=True)
    price_minor = fields.Int(load_default=0, validate=validate.Range(min=0))
    is_free = fields.Bool(load_default=True)
    
    # ✅ Global Trends Additions
    cover_image_url = fields.Str(allow_none=True)
    tags = fields.List(fields.Str(), load_default=[])
    timezone = fields.Str(load_default="Africa/Addis_Ababa")
    visibility = fields.Str(load_default="public", validate=validate.OneOf(["public", "private"]))

class EventUpdateSchema(Schema):
    title = fields.Str(validate=validate.Length(min=3, max=200))
    description = fields.Str(allow_none=True)
    venue = fields.Dict(allow_none=True)
    meeting_link = fields.Str(allow_none=True)
    start_at = fields.DateTime()
    end_at = fields.DateTime()
    capacity = fields.Int(allow_none=True, validate=validate.Range(min=1))
    registration_deadline = fields.DateTime(allow_none=True)
    price_minor = fields.Int(validate=validate.Range(min=0))
    is_free = fields.Bool()
    status = fields.Str(validate=validate.OneOf(["draft", "published", "cancelled"]))
    
    # ✅ Global Trends Additions
    cover_image_url = fields.Str(allow_none=True)
    tags = fields.List(fields.Str())