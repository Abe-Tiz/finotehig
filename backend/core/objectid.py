"""Helpers for safely converting path params to ObjectId."""

from bson import ObjectId
from bson.errors import InvalidId

from core.exceptions import ValidationError


def to_object_id(value, *, field: str = "id") -> ObjectId:
    """
    Convert a path param to a MongoDB ObjectId.

    Raises ValidationError (400) for non-ObjectId values like 'new' or ':id'
    instead of letting bson.InvalidId become a 500.
    """
    if isinstance(value, ObjectId):
        return value
    try:
        return ObjectId(str(value))
    except (InvalidId, TypeError):
        raise ValidationError(
            f"'{field}' must be a valid identifier.",
            details={field: str(value)},
        )