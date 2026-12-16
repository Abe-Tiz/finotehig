from flask import Blueprint, request
from core.response import success, error
from services.public import media_service

media_bp = Blueprint('public_media', __name__, url_prefix='/api/v1/public/media')


@media_bp.get('/categories')
def list_categories():
    try:
        return success(media_service.list_categories())
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


# @media_bp.get('/podcasts')
# def list_podcasts():
#     try:
#         return success(media_service.list_podcasts(
#             limit=int(request.args.get('limit', 100)),
#         ))
#     except Exception as e:
#         return error(code='internal_error', message=str(e), status=500)


@media_bp.get('/podcasts/<podcast_id>')
def get_podcast(podcast_id):
    try:
        doc = media_service.get_podcast(podcast_id)
        if not doc:
            return error(code='not_found', message='Podcast not found', status=404)
        return success(doc)
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@media_bp.get('/podcasts')
def list_podcasts():
    try:
        return success(media_service.list_podcasts(
            limit=int(request.args.get('limit', 100)),
            publisher_id=request.args.get('publisher_id'), # ✅ Added
        ))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)

@media_bp.get('')
def list_media():
    try:
        return success(media_service.list_media(
            content_type=request.args.get('content_type'),
            tag=request.args.get('tag'),
            limit=int(request.args.get('limit', 100)),
            publisher_id=request.args.get('publisher_id'), # ✅ Added
        ))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@media_bp.get('/<media_id>')
def get_media(media_id):
    try:
        doc = media_service.get_media(media_id)
        if not doc:
            return error(code='not_found', message='Media not found', status=404)
        return success(doc)
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)