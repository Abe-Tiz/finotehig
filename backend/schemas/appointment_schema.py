"""Marshmallow schemas for Appointment — SRS §3.2."""

from marshmallow import Schema, fields, validate, EXCLUDE


class AvailabilitySlotSchema(Schema):
    day_of_week = fields.Int(required=True, validate=validate.Range(min=0, max=6))
    start_time = fields.Str(required=True, validate=validate.Regexp(r"^\d{2}:\d{2}$"))
    end_time = fields.Str(required=True, validate=validate.Regexp(r"^\d{2}:\d{2}$"))
    slot_duration_min = fields.Int(load_default=30, validate=validate.Range(min=5, max=240))
    appointment_type = fields.Str(
        load_default="in_person", validate=validate.OneOf(["in_person", "remote", "hybrid"])
    )


class SetAvailabilitySchema(Schema):
    slots = fields.List(fields.Nested(AvailabilitySlotSchema), required=True)


class AppointmentBookSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    lawyer_id = fields.Str(required=True)
    appointment_type = fields.Str(required=True, validate=validate.OneOf(["in_person", "remote", "hybrid"]))
    scheduled_start = fields.DateTime(required=True)
    duration_min = fields.Int(load_default=30, validate=validate.Range(min=5, max=480))
    case_id = fields.Str(allow_none=True, load_default=None)
    location = fields.Dict(allow_none=True, load_default=None)
    meeting_link = fields.Str(allow_none=True, load_default=None)
    reason = fields.Str(allow_none=True, load_default=None, validate=validate.Length(max=1000))

    
class AppointmentRescheduleSchema(Schema):
    new_start = fields.DateTime(required=True)
    duration_min = fields.Int(load_default=30)


class AppointmentCancelSchema(Schema):
    reason = fields.Str(allow_none=True, validate=validate.Length(max=500))