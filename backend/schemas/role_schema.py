"""Role & permission schemas — SRS §3.8."""

from marshmallow import Schema, fields, validate


class PermissionCreateSchema(Schema):
    code = fields.Str(required=True, validate=validate.Length(min=3, max=100))
    module = fields.Str(required=True, validate=validate.Length(min=2, max=50))
    action = fields.Str(
        required=True,
        validate=validate.OneOf([
            "create", "read", "update", "delete",
            "approve", "moderate", "configure", "execute",
        ]),
    )
    description = fields.Str(load_default=None, allow_none=True,
                             validate=validate.Length(max=500))


class PermissionUpdateSchema(Schema):
    module = fields.Str(validate=validate.Length(min=2, max=50))
    action = fields.Str(
        validate=validate.OneOf([
            "create", "read", "update", "delete",
            "approve", "moderate", "configure", "execute",
        ])
    )
    description = fields.Str(allow_none=True, validate=validate.Length(max=500))


class RoleCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=2, max=60))
    slug = fields.Str(required=True, validate=validate.Regexp(r"^[a-z0-9_-]+$"))
    description = fields.Str(load_default=None, allow_none=True,
                             validate=validate.Length(max=500))
    parent_role_id = fields.Str(load_default=None, allow_none=True)
    permissions = fields.List(fields.Str(), load_default=list)


class RoleUpdateSchema(Schema):
    name = fields.Str(validate=validate.Length(min=2, max=60))
    description = fields.Str(allow_none=True, validate=validate.Length(max=500))
    parent_role_id = fields.Str(allow_none=True)


class BulkGrantSchema(Schema):
    permission_codes = fields.List(fields.Str(), required=True,
                                   validate=validate.Length(min=1))


class ReplacePermissionsSchema(Schema):
    permission_codes = fields.List(fields.Str(), required=True)


class AssignRoleSchema(Schema):
    user_id = fields.Str(required=True)
    role_id = fields.Str(required=True)
    expires_at = fields.DateTime(load_default=None, allow_none=True)


class AdminUserCreateSchema(Schema):
    email = fields.Email(required=True)
    phone = fields.Str(required=True, validate=validate.Length(min=10, max=20))
    password = fields.Str(required=True, validate=validate.Length(min=8))
    full_name = fields.Str(required=True, validate=validate.Length(min=2, max=120))
    user_type = fields.Str(required=True,
                           validate=validate.OneOf(["lawyer", "customer", "admin", "support"]))
    role_slugs = fields.List(fields.Str(), load_default=list)
    role_ids = fields.List(fields.Str(), load_default=list)