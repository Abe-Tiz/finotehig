from core.database import get_db
from core.public_helpers import serialize_list


def get_lawyer_ratings(lawyer_id):
    try:
        db = get_db()
        rows = list(
            db.ratings.find(
                {'lawyer_id': str(lawyer_id), 'status': 'published'},
                {
                    '_id': 1, 'overall_score': 1, 'review_text': 1,
                    'professionalism': 1, 'communication': 1,
                    'expertise': 1, 'punctuality': 1, 'value': 1,
                    'response': 1, 'created_at': 1,
                },
            ).sort('created_at', -1).limit(50)
        )

        total = len(rows)
        avg = round(sum(r.get('overall_score', 0) for r in rows) / total, 2) if total else None

        dist = {str(k): 0 for k in range(1, 6)}
        for r in rows:
            k = str(int(r.get('overall_score', 0)))
            if k in dist:
                dist[k] += 1

        return {
            'ratings': serialize_list(rows),
            'stats': {
                'count':        total,
                'avg_overall':  avg,
                'distribution': dist,
            },
        }
    except Exception:
        return {'ratings': [], 'stats': {'count': 0, 'avg_overall': None, 'distribution': {}}}