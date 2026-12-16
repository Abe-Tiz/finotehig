from flask import Blueprint, request
from core.response import success, error
from services.public import (
    lawyer_service,
    credential_service,
    rating_service,
    appointment_service,
    service_offering_service,
)


from services.loyalty_service import get_public_tier_badge # ✅ Import


lawyers_bp = Blueprint('public_lawyers', __name__, url_prefix='/api/v1/public/lawyers')


@lawyers_bp.get('')
def list_lawyers():
    try:
        return success(lawyer_service.search_lawyers(
            query=request.args.get('q'),
            city=request.args.get('city'),
            region=request.args.get('region'),
            specialties=request.args.getlist('specialty') or None,
            languages=request.args.getlist('language') or None,
            service_modes=request.args.getlist('mode') or None,
            min_rating=float(request.args['min_rating']) if request.args.get('min_rating') else None,
            loyalty_tier=request.args.get('loyalty_tier'),
            price_min=int(request.args['price_min']) if request.args.get('price_min') else None,
            price_max=int(request.args['price_max']) if request.args.get('price_max') else None,
            limit=int(request.args.get('limit', 50)),
            text_search=request.args.get('text', '').lower() == 'true',
            available_only=request.args.get('available', '').lower() == 'true',
            
        ))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@lawyers_bp.post('/near-me')
def near_me():
    try:
        b = request.get_json(silent=True) or {}
        return success(lawyer_service.search_near_me(
            latitude=b.get('latitude'),
            longitude=b.get('longitude'),
            radius_km=b.get('radius_km'),
            specialties=b.get('specialties') or None,
            languages=b.get('languages') or None,
            service_modes=b.get('service_modes') or None,
            min_rating=b.get('min_rating'),
            limit=b.get('limit', 100),
        ))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@lawyers_bp.get('/map')
def map_view():
    try:
        return success(lawyer_service.search_map(
            south=request.args.get('south'),
            west=request.args.get('west'),
            north=request.args.get('north'),
            east=request.args.get('east'),
            specialties=request.args.getlist('specialty') or None,
            languages=request.args.getlist('language') or None,
            min_rating=float(request.args['min_rating']) if request.args.get('min_rating') else None,
            limit=int(request.args.get('limit', 200)),
        ))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)

@lawyers_bp.get('/specialties')
def list_specialties():
    try:
        return success(lawyer_service.list_specialties())
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)

# @lawyers_bp.get('/<lawyer_id>/slots')
# def lawyer_slots(lawyer_id):
#     return success(appointment_service.get_availability(lawyer_id))



@lawyers_bp.get('/<lawyer_id>')
def get_lawyer(lawyer_id):
    try:
        doc = lawyer_service.get_lawyer(lawyer_id)
        if not doc:
            return error(code='not_found', message='Lawyer not found', status=404)
            
        # ✅ FIX: Pass the user_id from the doc, NOT the lawyer_id from the URL
        user_id = doc.get("user_id")
        if user_id:
            doc["loyalty_tier"] = get_public_tier_badge(str(user_id))
        else:
            doc["loyalty_tier"] = None
        
        return success(doc)
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)

    

# @lawyers_bp.get('/<lawyer_id>')
# def get_lawyer(lawyer_id):
#     try:
#         doc = lawyer_service.get_lawyer(lawyer_id)
#         if not doc:
#             return error(code='not_found', message='Lawyer not found', status=404)
#         return success(doc)
#     except Exception as e:
#         return error(code='internal_error', message=str(e), status=500)


@lawyers_bp.get('/<lawyer_id>/extras')
def lawyer_extras(lawyer_id):
    try:
        return success(credential_service.get_extras(lawyer_id))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@lawyers_bp.get('/<lawyer_id>/reviews')
def lawyer_reviews(lawyer_id):
    try:
        return success(rating_service.get_lawyer_ratings(lawyer_id))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@lawyers_bp.get('/<lawyer_id>/slots')
def lawyer_slots(lawyer_id):
    try:
        return success(appointment_service.get_availability(lawyer_id))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)


@lawyers_bp.get('/<lawyer_id>/services')
def lawyer_services(lawyer_id):
    try:
        return success(service_offering_service.list_offerings(
            lawyer_id=lawyer_id,
            limit=100,
        ))
    except Exception as e:
        return error(code='internal_error', message=str(e), status=500)



    
