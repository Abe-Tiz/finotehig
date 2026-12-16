from marshmallow import Schema, fields, validate


class TopupSchema(Schema):
    amount_minor = fields.Int(required=True, validate=validate.Range(min=100))
    method = fields.Str(load_default="card",
                        validate=validate.OneOf(["card", "mobile_money", "bank"]))


class WithdrawalSchema(Schema):
    amount_minor = fields.Int(required=True, validate=validate.Range(min=1))
    destination_type = fields.Str(required=True,
                                  validate=validate.OneOf(["bank", "mobile_money"]))
    destination_details = fields.Dict(required=True)


class WalletAdjustSchema(Schema):
    user_id = fields.Str(required=True)
    amount_minor = fields.Int(required=True)
    reason = fields.Str(required=True, validate=validate.Length(min=3, max=500))


class WalletFreezeSchema(Schema):
    user_id = fields.Str(required=True)
    reason = fields.Str(required=True, validate=validate.Length(min=3, max=500))


class TransferSchema(Schema):
    from_user_id = fields.Str(load_default=None)
    to_user_id = fields.Str(required=True)
    amount_minor = fields.Int(required=True, validate=validate.Range(min=1))
    reason = fields.Str(load_default="Wallet transfer", validate=validate.Length(min=3, max=500))