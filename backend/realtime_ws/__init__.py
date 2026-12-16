"""Real-time WebSocket handlers (project-local, not the PyPI websockets package)."""

# Import handlers so their @socketio.on decorators register
from realtime_ws import consultation_ws   # noqa: F401
from realtime_ws import notification_ws   # noqa: F401
from realtime_ws import toggle_ws         # noqa: F401