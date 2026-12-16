"""WSGI entrypoint for Passenger, gunicorn, or uWSGI."""

import os

from app import create_app

app = create_app(os.getenv("FLASK_ENV", "production"))
application = app
