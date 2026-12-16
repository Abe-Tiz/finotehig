"""Unit tests for lawyer search — SRS §3.11."""

from services.geo_service import haversine_km, privacy_point


def test_haversine():
    # Addis Ababa → ~20km east
    d = haversine_km(9.0192, 38.7578, 9.0192, 38.9392)
    assert 19 < d < 21


def test_privacy_point_rounds_coords():
    p = privacy_point([38.75789, 9.01921])
    assert p["type"] == "Point"
    assert p["coordinates"] == [38.76, 9.02]


def test_privacy_point_handles_empty():
    p = privacy_point([])
    assert p["coordinates"] == [0.0, 0.0]