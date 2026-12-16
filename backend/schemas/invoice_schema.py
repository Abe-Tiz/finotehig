from marshmallow import Schema, fields, validate


class LineItemSchema(Schema):
    description = fields.Str(required=True, validate=validate.Length(min=1, max=300))
    qty = fields.Int(required=True, validate=validate.Range(min=1))
    unit_price_minor = fields.Int(required=True, validate=validate.Range(min=0))


class InvoiceCreateSchema(Schema):
    issuer_id = fields.Str(required=True)
    payer_id = fields.Str(required=True)
    reference_type = fields.Str(
        required=True,
        validate=validate.OneOf(["consultation", "appointment", "service", "event"]),
    )
    reference_id = fields.Str(required=True)
    line_items = fields.List(fields.Nested(LineItemSchema), required=True)
    currency = fields.Str(load_default=None, allow_none=True)
    tax_minor = fields.Int(load_default=None, allow_none=True, validate=validate.Range(min=0))
    discount_minor = fields.Int(load_default=0, validate=validate.Range(min=0))
    case_id = fields.Str(load_default=None, allow_none=True)
    due_at = fields.DateTime(load_default=None, allow_none=True)


class InvoiceVoidSchema(Schema):
    reason = fields.Str(required=True, validate=validate.Length(min=3, max=500))
