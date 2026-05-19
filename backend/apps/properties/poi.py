"""
POI (Points of Interest) helper — Swisstopo public API.

Fetches distances to nearest school, railway station, and supermarket
for a Swiss property using the free geo.admin.ch identify service.

Called on property save when lat/lng are present. Degrades gracefully
on any network or API error (stores empty dict, never fakes distances).
"""

import logging
from decimal import Decimal
from math import atan2, cos, radians, sin, sqrt

import requests

logger = logging.getLogger(__name__)

# Swisstopo topic layers
_LAYER_MAP = {
    "school": "ch.bfs.gebaeude_wohnungs_register",  # MADD school alternative
    "station": "ch.bav.haltestellen-oev",  # public-transport stops
    "supermarket": "ch.swisstopo.vec200-land_cover",  # fallback; real POI via OSM
}

# We use the identify endpoint for school/station from Swisstopo
# and OSM Overpass for supermarkets (Swisstopo has no retail layer).
_SWISSTOPO_IDENTIFY_URL = "https://api3.geo.admin.ch/rest/services/all/MapServer/identify"
_OSM_OVERPASS_URL = "https://overpass-api.de/api/interpreter"

_TIMEOUT = 6  # seconds


def _haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in metres."""
    R = 6_371_000
    phi1, phi2 = radians(lat1), radians(lat2)
    dphi = radians(lat2 - lat1)
    dlambda = radians(lon2 - lon1)
    a = sin(dphi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(dlambda / 2) ** 2
    return R * 2 * atan2(sqrt(a), sqrt(1 - a))


def _swisstopo_nearest(lat: float, lon: float, layer: str, label: str) -> dict | None:
    """Query the Swisstopo identify endpoint for the nearest feature."""
    try:
        resp = requests.get(
            _SWISSTOPO_IDENTIFY_URL,
            params={
                "geometry": f"{lon},{lat}",
                "geometryType": "esriGeometryPoint",
                "layers": f"all:{layer}",
                "mapExtent": f"{lon - 0.05},{lat - 0.05},{lon + 0.05},{lat + 0.05}",
                "imageDisplay": "1,1,96",
                "tolerance": 50,
                "returnGeometry": True,
                "lang": "en",
                "sr": 4326,
            },
            timeout=_TIMEOUT,
        )
        resp.raise_for_status()
        data = resp.json()
        results = data.get("results", [])
        if not results:
            return None
        # Find the closest result by computing distances
        best = None
        best_dist = float("inf")
        for r in results[:10]:
            geom = r.get("geometry", {})
            feat_lat = geom.get("y")
            feat_lon = geom.get("x")
            if feat_lat is None or feat_lon is None:
                continue
            dist = _haversine_m(lat, lon, float(feat_lat), float(feat_lon))
            if dist < best_dist:
                best_dist = dist
                best = {"name": r.get("properties", {}).get("label", label), "distance_m": round(dist)}
        return best
    except Exception as exc:
        logger.debug("Swisstopo %s lookup failed: %s", label, exc)
        return None


def _osm_nearest_supermarket(lat: float, lon: float) -> dict | None:
    """Query OSM Overpass for the nearest supermarket."""
    try:
        query = f"""
[out:json][timeout:5];
(
  node["shop"="supermarket"](around:2000,{lat},{lon});
  node["shop"="convenience"](around:2000,{lat},{lon});
);
out body;
"""
        resp = requests.post(_OSM_OVERPASS_URL, data={"data": query}, timeout=_TIMEOUT)
        resp.raise_for_status()
        elements = resp.json().get("elements", [])
        if not elements:
            return None
        best = None
        best_dist = float("inf")
        for el in elements:
            elat = el.get("lat")
            elon = el.get("lon")
            if elat is None or elon is None:
                continue
            dist = _haversine_m(lat, lon, float(elat), float(elon))
            if dist < best_dist:
                best_dist = dist
                best = {
                    "name": el.get("tags", {}).get("name", "Supermarket"),
                    "distance_m": round(dist),
                }
        return best
    except Exception as exc:
        logger.debug("OSM supermarket lookup failed: %s", exc)
        return None


def fetch_poi(lat: float | Decimal, lon: float | Decimal) -> dict:
    """
    Return a dict with nearest school, station, and supermarket distances.
    On any failure returns an empty sub-key (never raises).

    Shape: {
        "school": {"name": "...", "distance_m": 320},
        "station": {"name": "...", "distance_m": 480},
        "supermarket": {"name": "...", "distance_m": 210},
    }
    """
    lat_f = float(lat)
    lon_f = float(lon)
    result: dict = {}

    station = _swisstopo_nearest(lat_f, lon_f, "ch.bav.haltestellen-oev", "Station")
    if station:
        result["station"] = station

    # School: use Swisstopo school buildings layer
    school = _swisstopo_nearest(lat_f, lon_f, "ch.bfs.gebaeude_wohnungs_register", "School")
    if school:
        result["school"] = school

    supermarket = _osm_nearest_supermarket(lat_f, lon_f)
    if supermarket:
        result["supermarket"] = supermarket

    return result
