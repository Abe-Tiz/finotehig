from marshmallow import Schema, fields, validate


class PodcastCreateSchema(Schema):
    title = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    description = fields.Str(allow_none=True)
    language = fields.Str(load_default="en")
    category_id = fields.Str(allow_none=True)
    cover_image_url = fields.Str(allow_none=True)


class EpisodeCreateSchema(Schema):
    title = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    audio_url = fields.Str(required=True)
    description = fields.Str(allow_none=True)
    duration_seconds = fields.Int(allow_none=True, validate=validate.Range(min=0))
    episode_number = fields.Int(allow_none=True)


class MediaCreateSchema(Schema):
    content_type = fields.Str(required=True,
                              validate=validate.OneOf(["video", "audio", "article"]))
    title = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    url = fields.Str(required=True)
    description = fields.Str(allow_none=True)
    thumbnail_url = fields.Str(allow_none=True)
    tags = fields.List(fields.Str(), load_default=list)
    category_id = fields.Str(allow_none=True)


class BookmarkSchema(Schema):
    media_type = fields.Str(required=True,
                            validate=validate.OneOf(["podcast_episode", "media_content"]))
    media_id = fields.Str(required=True)


class PlaylistCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=1, max=120))
    items = fields.List(fields.Dict(), load_default=list)


class PlaylistAddSchema(Schema):
    media_type = fields.Str(required=True)
    media_id = fields.Str(required=True)
    order = fields.Int(load_default=0)




class CategoryCreateSchema(Schema):
    """Payload for admin-created media category."""
    name    = fields.Str(required=True, validate=validate.Length(min=2, max=80))
    name_am = fields.Str(required=False, allow_none=True,
                         validate=validate.Length(min=1, max=80))
    description = fields.Str(required=False, allow_none=True,
                             validate=validate.Length(max=500))
    is_active   = fields.Bool(load_default=True)    



class CategoryCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=2, max=100))
    name_am = fields.Str(allow_none=True, validate=validate.Length(max=100))
    parent_id = fields.Str(allow_none=True)
    description = fields.Str(allow_none=True, validate=validate.Length(max=500))


class CategoryUpdateSchema(Schema):
    name = fields.Str(validate=validate.Length(min=2, max=100))
    name_am = fields.Str(allow_none=True, validate=validate.Length(max=100))
    parent_id = fields.Str(allow_none=True)
    description = fields.Str(allow_none=True, validate=validate.Length(max=500))
    is_active = fields.Bool()    