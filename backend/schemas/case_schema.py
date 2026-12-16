"""Marshmallow schemas for Case — SRS §3.1."""

from marshmallow import Schema, fields, validate


class CaseCreateSchema(Schema):
    title = fields.Str(required=True, validate=validate.Length(min=3, max=200))
    description = fields.Str(load_default=None, validate=validate.Length(max=10000))
    lawyer_id = fields.Str(required=True)
    customer_id = fields.Str(required=True)
    category_id = fields.Str(load_default=None, allow_none=True)
    tags = fields.List(fields.Str(), load_default=list)
    priority = fields.Str(load_default="medium", validate=validate.OneOf(["low", "medium", "high"]))


class CaseUpdateSchema(Schema):
    title = fields.Str(validate=validate.Length(min=3, max=200))
    description = fields.Str(validate=validate.Length(max=10000))
    category_id = fields.Str(allow_none=True)
    tags = fields.List(fields.Str())
    priority = fields.Str(validate=validate.OneOf(["low", "medium", "high"]))


class CaseStatusSchema(Schema):
    status = fields.Str(
        required=True,
        validate=validate.OneOf(["open", "in_progress", "on_hold", "closed", "archived"]),
    )


class CaseNoteSchema(Schema):
    content = fields.Str(required=True, validate=validate.Length(min=1, max=20000))
    is_private = fields.Bool(load_default=False)
    attachments = fields.List(fields.Str(), load_default=list)