# backend/schemas/ai_schema.py
from marshmallow import Schema, fields, validate

class DraftCreateSchema(Schema):
    draft_type = fields.Str(
        required=True,
        validate=validate.OneOf([
            'contract', 'legal_opinion', 'letter', 'memo',
            'pleading', 'nda', 'employment_agreement',
            'service_agreement', 'lease', 'power_of_attorney',
            'demand_letter', 'settlement_agreement', 'custom',
        ]),
    )
    input = fields.Str(required=True, validate=validate.Length(min=10, max=5000))
    context = fields.Str(load_default=None, allow_none=True)

    # New: grounding sources
    case_id = fields.Str(load_default=None, allow_none=True)
    document_ids = fields.List(fields.Str(), load_default=list)
    template_id = fields.Str(load_default=None, allow_none=True)

    # New: generation hints
    tone = fields.Str(
        load_default='formal',
        validate=validate.OneOf(['formal', 'neutral', 'persuasive', 'plain']),
    )
    language = fields.Str(load_default='en', validate=validate.OneOf(['en', 'am']))
    length = fields.Str(
        load_default='medium',
        validate=validate.OneOf(['short', 'medium', 'long']),
    )
    jurisdiction = fields.Str(load_default='Ethiopia')