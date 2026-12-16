from marshmallow import Schema, fields, validate,EXCLUDE


class OfferingCreateSchema(Schema):
    class Meta:
        unknown = EXCLUDE
    title = fields.Str(required=True, validate=validate.Length(min=3, max=200))
    description = fields.Str(allow_none=True)
    category_id = fields.Str(allow_none=True)
    pricing_type = fields.Str(required=True,
                              validate=validate.OneOf(["fixed", "variable", "hourly"]))
    price_minor = fields.Int(required=True, validate=validate.Range(min=0))
    currency = fields.Str(load_default="ETB")
    lead_time_days = fields.Int(allow_none=True, validate=validate.Range(min=0))
    deliverable_template_url = fields.Str(allow_none=True)
    terms_of_service = fields.Str(allow_none=True)


class OfferingUpdateSchema(Schema):
    class Meta:
        unknown = EXCLUDE
    title = fields.Str(validate=validate.Length(min=3, max=200))
    description = fields.Str(allow_none=True)
    pricing_type = fields.Str(validate=validate.OneOf(["fixed", "variable", "hourly"]))
    price_minor = fields.Int(validate=validate.Range(min=0))
    lead_time_days = fields.Int(allow_none=True, validate=validate.Range(min=0))
    deliverable_template_url = fields.Str(allow_none=True)
    terms_of_service = fields.Str(allow_none=True)
    is_active = fields.Bool()


class ServiceRequestCreateSchema(Schema):
    requirements = fields.Str(allow_none=True)
    terms_accepted = fields.Bool(required=True)
    case_id = fields.Str(allow_none=True)
    consultation_id = fields.Str(allow_none=True)


class ServiceRequestStatusSchema(Schema):
    class Meta:
        unknown = EXCLUDE
    
    status = fields.Str(
        required=True,
        validate=validate.OneOf([
            "accepted", "rejected", "in_progress",
            "delivered", "completed", "cancelled",
        ])
    )
    # ★ Added fields for the lifecycle
    reason = fields.Str(allow_none=True)             # For rejection
    deliverable_url = fields.Str(allow_none=True)    # For delivery
    rating = fields.Int(allow_none=True, validate=validate.Range(min=1, max=5)) # For review
    review = fields.Str(allow_none=True)  