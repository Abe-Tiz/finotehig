"""Marshmallow schemas for Consultation — SRS §3.3."""

from marshmallow import Schema, fields, validate


class ConsultationRequestSchema(Schema):
    lawyer_id = fields.Str(required=True)
    mode = fields.Str(required=True, validate=validate.OneOf(["chat", "voice", "video"]))
    requested_start = fields.DateTime(allow_none=True)
    case_id = fields.Str(allow_none=True)
    fee_minor = fields.Int(load_default=0, validate=validate.Range(min=0))
    currency = fields.Str(load_default="ETB")


class ConsultationRescheduleSchema(Schema):
    new_start = fields.DateTime(required=True)


class ConsultationDeclineSchema(Schema):
    reason = fields.Str(allow_none=True, validate=validate.Length(max=500))


class MessageSendSchema(Schema):
    message_type = fields.Str(load_default="text", validate=validate.OneOf(["text", "file", "image"]))
    content = fields.Str(allow_none=True, validate=validate.Length(max=5000))
    attachment_id = fields.Str(allow_none=True)


class TranscriptSchema(Schema):
    language = fields.Str(required=True)
    content = fields.Str(required=True, validate=validate.Length(min=1))
    ai_summary = fields.Str(allow_none=True)
    consent_given = fields.Bool(required=True)