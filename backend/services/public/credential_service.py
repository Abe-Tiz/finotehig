from core.database import get_db
from core.public_helpers import serialize_list


def get_extras(lawyer_id):
    try:
        db = get_db()
        creds = list(
            db.lawyer_credentials.find(
                {'user_id': str(lawyer_id), 'verification_status': 'verified'},
                {
                    '_id': 1, 'title': 1, 'credential_type': 1,
                    'issuing_institution': 1, 'storage_mode': 1,
                    'external_source': 1, 'external_url': 1,
                    'issue_date': 1, 'verification_status': 1,
                },
            ).limit(100)
        )
        pubs = list(
            db.publications.find(
                {'user_id': str(lawyer_id)},
                {'_id': 1, 'title': 1, 'publisher': 1, 'url': 1, 'year': 1},
            ).limit(50)
        )
        return {
            'credentials':  serialize_list(creds),
            'publications': serialize_list(pubs),
            'verification_badges': ['Verified bar license'] if creds else [],
        }
    except Exception:
        return {'credentials': [], 'publications': [], 'verification_badges': []}