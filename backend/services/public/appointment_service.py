from core.database import get_db
from core.public_helpers import serialize_list


def get_availability(lawyer_id):
    try:
        db = get_db()
        slots = list(
            db.appointments_availability.find(
                {'lawyer_id': str(lawyer_id)},
                {
                    '_id': 1, 'day_of_week': 1, 'start_time': 1,
                    'end_time': 1, 'slot_duration_min': 1,
                    'appointment_type': 1,
                },
            )
        )
        return serialize_list(slots)
    except Exception:
        return []