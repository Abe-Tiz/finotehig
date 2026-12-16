from .lawyers_routes   import lawyers_bp
from .services_routes  import services_bp
from .courses_routes   import courses_bp
from .events_routes    import events_bp
from .media_routes     import media_bp
from .metadata_routes  import metadata_bp
from .contact_routes import contact_bp

ALL_PUBLIC_BLUEPRINTS = [
    lawyers_bp,
    services_bp,
    courses_bp,
    events_bp,
    media_bp,
    metadata_bp,
    contact_bp,
]
