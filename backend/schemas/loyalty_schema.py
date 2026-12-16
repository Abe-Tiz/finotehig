from marshmallow import Schema, fields, validate,EXCLUDE


class RedeemSchema(Schema):
    points = fields.Int(required=True, validate=validate.Range(min=1))


class TierUpsertSchema(Schema):
    name = fields.Str(required=True)
    # ✅ Added target_role
    target_role = fields.Str(required=True, validate=validate.OneOf(["lawyer", "customer"]))
    
    # ✅ Renamed min_points -> min_score and max_points -> max_score
    min_score = fields.Float(required=True, validate=validate.Range(min=0))
    max_score = fields.Float(required=True, validate=validate.Range(min=0))
    
    # ✅ Added strict requirements
    min_jobs = fields.Int(load_default=0, validate=validate.Range(min=0))
    min_success_rate = fields.Float(load_default=0.0, validate=validate.Range(min=0, max=100))
    
    search_boost = fields.Float(load_default=0.0, validate=validate.Range(min=0, max=1.0))
    benefits = fields.Dict(load_default=dict)


class meta:
    unknown = EXCLUDE

class AdminAdjustSchema(Schema):
    user_id = fields.Str(required=True)
    points = fields.Int(required=True)
    reason = fields.Str(required=True, validate=validate.Length(min=3, max=500))