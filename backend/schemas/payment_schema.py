from marshmallow import Schema, fields, validate


class PaymentInitiateSchema(Schema):
    invoice_id = fields.Str(required=True)
    amount_minor = fields.Int(required=True, validate=validate.Range(min=1))
    method = fields.Str(
        required=True,
        validate=validate.OneOf(["card", "mobile_money", "bank", "wallet"]),
    )


class PaymentCallbackSchema(Schema):
    payment_reference = fields.Str(required=True)
    status = fields.Str(required=True, validate=validate.OneOf(["success", "failed", "pending"]))
    gateway_txn_id = fields.Str(load_default=None, allow_none=True)
    failure_reason = fields.Str(load_default=None, allow_none=True)


class RefundRequestSchema(Schema):
    payment_id = fields.Str(required=True)
    amount_minor = fields.Int(required=True, validate=validate.Range(min=1))
    reason = fields.Str(required=True, validate=validate.Length(min=3, max=500))