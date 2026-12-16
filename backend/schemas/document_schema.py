"""Marshmallow schemas for Document — SRS §3.4."""

from marshmallow import Schema, fields, validate


class FolderCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=1, max=120))
    case_id = fields.Str(allow_none=True)
    parent_folder_id = fields.Str(allow_none=True)


class DocumentShareSchema(Schema):
    shared_with_user_id = fields.Str(required=False, allow_none=True)
    email = fields.Email(required=False, allow_none=True)
    permission = fields.Str(
        required=True,
        validate=validate.OneOf(["read", "view", "download", "edit"]),
    )
    expires_at = fields.DateTime(required=False, allow_none=True)