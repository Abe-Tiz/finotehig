from marshmallow import Schema, fields, validate


class RatingCreateSchema(Schema):
    interaction_type = fields.Str(required=True, validate=validate.OneOf(["consultation", "appointment", "case","service"]))
    interaction_id = fields.Str(required=True)
    overall_score = fields.Int(required=True, validate=validate.Range(min=1, max=5))
    review_text = fields.Str(allow_none=True, validate=validate.Length(max=5000))
    professionalism = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))
    communication = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))
    expertise = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))
    punctuality = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))
    value = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))


class RatingUpdateSchema(Schema):
    overall_score = fields.Int(validate=validate.Range(min=1, max=5))
    review_text = fields.Str(allow_none=True, validate=validate.Length(max=5000))
    professionalism = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))
    communication = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))
    expertise = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))
    punctuality = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))
    value = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5))


class ReplySchema(Schema):
    response_text = fields.Str(required=True, validate=validate.Length(min=1, max=3000))


class ModerateSchema(Schema):
    status = fields.Str(required=True, validate=validate.OneOf(["published", "hidden", "removed"]))
    reason = fields.Str(allow_none=True, validate=validate.Length(max=500))


class ReportSchema(Schema):
    reason = fields.Str(required=True, validate=validate.Length(min=3, max=1000))