from marshmallow import Schema, fields, validate


class CredentialMetaSchema(Schema):
    """Shared metadata for both upload and link modes."""
    credential_type = fields.Str(required=True,
                                 validate=validate.OneOf(["degree", "license", "specialization", "cle"]))
    title = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    issuing_institution = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    issue_date = fields.DateTime(allow_none=True)
    expiry_date = fields.DateTime(allow_none=True)


class CredentialLinkSchema(CredentialMetaSchema):
    external_url = fields.Str(required=True)
    external_source = fields.Str(allow_none=True,
                                 validate=validate.OneOf([
                                     "credly", "linkedin", "coursera", "edx",
                                     "udemy", "university", "bar_association", "other",
                                 ]))
    credential_id_external = fields.Str(allow_none=True, validate=validate.Length(max=200))


class CredentialUpdateSchema(Schema):
    title = fields.Str(validate=validate.Length(min=2, max=200))
    issuing_institution = fields.Str(validate=validate.Length(min=2, max=200))
    issue_date = fields.DateTime(allow_none=True)
    expiry_date = fields.DateTime(allow_none=True)
    external_url = fields.Str(allow_none=True)
    external_source = fields.Str(allow_none=True)
    credential_id_external = fields.Str(allow_none=True)


class VerifySchema(Schema):
    status = fields.Str(required=True, validate=validate.OneOf(["verified", "rejected"]))
    rejection_reason = fields.Str(allow_none=True, validate=validate.Length(max=500))


class PublicationCreateSchema(Schema):
    publication_type = fields.Str(required=True,
                                  validate=validate.OneOf(["article", "book", "award", "media", "membership"]))
    title = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    description = fields.Str(allow_none=True)
    url = fields.Str(allow_none=True)
    published_date = fields.DateTime(allow_none=True)