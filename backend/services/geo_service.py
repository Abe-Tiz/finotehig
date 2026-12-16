"""
Geo helpers — SRS FR-106, FR-109, FR-110, FR-113, NFR-16.
Geo-ranking uses MongoDB's $geoNear aggregation.
"""

from __future__ import annotations

from math import radians, cos, sin, asin, sqrt, pi
import random
from typing import Iterable

from bson import ObjectId

from core.collections import Collections
from core.database import get_db
from core.logger import get_logger
from core.platform_config import number as platform_number

log = get_logger(__name__)

EARTH_RADIUS_KM = 6371.0


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two lat/lon points in km."""
    lat1, lon1, lat2, lon2 = map(radians, (lat1, lon1, lat2, lon2))
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_KM * asin(sqrt(a))


def near_lawyers(
    *,
    longitude: float,
    latitude: float,
    radius_km: float,
    extra_match: dict | None = None,
    limit: int = 50,
    include_distance: bool = True,
) -> list[dict]:
    """
    $geoNear over lawyer_profiles. Returns docs with `distance_km` in meters→km.
    Caller is responsible for RBAC and privacy (approximate vs exact — NFR-16).
    """
    db = get_db()
    pipeline = [
        {
            "$geoNear": {
                "near": {"type": "Point", "coordinates": [longitude, latitude]},
                "distanceField": "distance_m",
                "maxDistance": radius_km * 1000,
                "spherical": True,
                "key": "gps_location",
                "query": extra_match or {},
            }
        },
        {"$limit": limit},
    ]
    results = list(db[Collections.LAWYER_PROFILES].aggregate(pipeline))
    if include_distance:
        for r in results:
            r["distance_km"] = round(r.get("distance_m", 0) / 1000.0, 2)
    return results


def point_in_service_radius(lawyer_gps: dict, service_radius_km: float,
                            target_lat: float, target_lon: float) -> bool:
    """Used when filtering in-person only (SRS FR-113)."""
    if not lawyer_gps or not service_radius_km:
        return True
    coords = lawyer_gps.get("coordinates") or []
    if len(coords) != 2:
        return True
    lon, lat = coords
    d = haversine_km(lat, lon, target_lat, target_lon)
    return d <= service_radius_km


def privacy_point(coords: list[float], jitter_km: float | None = None) -> dict:
    """
    Return an approximate location (NFR-16) — coords jittered by ~1.5 km
    rounded to 2 decimals for display before booking confirmation.
    """
    if not coords or len(coords) != 2:
        return {"type": "Point", "coordinates": [0.0, 0.0]}
    lon, lat = coords
    radius = jitter_km if jitter_km is not None else platform_number(
        "search_privacy_jitter_km", 1.5, minimum=0.1, maximum=20,
    )
    # Add a random offset in the configured radius, then round for display.
    distance = radius * sqrt(random.random())
    bearing = random.random() * 2 * pi
    lat_offset = distance * cos(bearing) / 111.32
    lon_scale = max(0.01, 111.32 * cos(radians(lat)))
    lon_offset = distance * sin(bearing) / lon_scale
    approximate_lat = max(-90.0, min(90.0, lat + lat_offset))
    approximate_lon = ((lon + lon_offset + 180) % 360) - 180
    return {"type": "Point", "coordinates": [round(approximate_lon, 2), round(approximate_lat, 2)]}
