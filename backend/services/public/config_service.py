from core.database import get_db

PUBLIC_SETTINGS_KEYS = {
    'app_name', 'contact_email', 'contact_phone', 'address',
    'social_facebook', 'social_twitter', 'social_linkedin', 'social_youtube',
    'currency', 'default_language',
}


def get_config():
    try:
        db = get_db()
        rows = list(db.settings.find({
            'category': {'$in': ['branding', 'general']},
            'key':      {'$in': list(PUBLIC_SETTINGS_KEYS)},
        }))
        m = {r['key']: r.get('value') for r in rows}
        return {
            'app_name':      m.get('app_name') or 'Catchy Finote-hig',
            'contact_email': m.get('contact_email') or 'hello@catchyfinote.com',
            'contact_phone': m.get('contact_phone'),
            'address':       m.get('address'),
            'currency':      m.get('currency') or 'ETB',
            'default_language': m.get('default_language') or 'en',
            'social': {
                'facebook': m.get('social_facebook'),
                'twitter':  m.get('social_twitter'),
                'linkedin': m.get('social_linkedin'),
                'youtube':  m.get('social_youtube'),
            },
        }
    except Exception:
        return {}