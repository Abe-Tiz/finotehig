"""Marshmallow schemas for Search — SRS §3.11."""

from marshmallow import Schema, fields, validate


class LawyerProfileUpsertSchema(Schema):
    license_number = fields.Str(required=True, validate=validate.Length(min=3, max=50))
    bar_registration_number = fields.Str(allow_none=True)
    bar_association = fields.Str(allow_none=True)
    years_of_experience = fields.Int(allow_none=True, validate=validate.Range(min=0, max=80))
    bio = fields.Str(allow_none=True, validate=validate.Length(max=3000))
    specialties = fields.List(fields.Str(), load_default=list)
    languages = fields.List(fields.Str(), load_default=list)
    service_modes = fields.List(
        fields.Str(validate=validate.OneOf(["in_person", "remote"])),
        load_default=list,
    )
    practice_address = fields.Dict(allow_none=True)
    gps_location = fields.Dict(allow_none=True)
    service_radius_km = fields.Int(allow_none=True, validate=validate.Range(min=0, max=200))
    hourly_rate_minor = fields.Int(allow_none=True, validate=validate.Range(min=0))
    currency = fields.Str(load_default="ETB")


class NearMeSchema(Schema):
    latitude = fields.Float(required=True, validate=validate.Range(min=-90, max=90))
    longitude = fields.Float(required=True, validate=validate.Range(min=-180, max=180))
    radius_km = fields.Float(load_default=None, allow_none=True, validate=validate.Range(min=0.1))
    specialties = fields.List(fields.Str(), load_default=list)
    languages = fields.List(fields.Str(), load_default=list)
    service_modes = fields.List(fields.Str(), load_default=list)
    min_rating = fields.Float(allow_none=True, validate=validate.Range(min=0, max=5))
