"""Deterministic property × search-profile scorer.

Pure DB logic — works with or without AI credentials. When AI is configured the
endpoint optionally appends LLM-written rationales on top of the score.

E4 — polygon geometry filter:
  If a SearchProfile has ``polygon_geojson`` set AND the property has
  ``latitude``/``longitude``, a pure-Python ray-casting point-in-polygon test
  runs BEFORE the attribute score is computed. A property outside the polygon
  receives score 0 regardless of attributes. No external geometry dependencies.
"""

from decimal import Decimal
from typing import Any

from apps.contacts.models import SearchProfile
from apps.properties.models import Property


# ---------------------------------------------------------------------------
# Pure-Python point-in-polygon (ray casting, no external deps)
# ---------------------------------------------------------------------------

def _point_in_polygon(lat: float, lng: float, coordinates: list[list[list[float]]]) -> bool:
    """Ray-casting test for a GeoJSON Polygon's first ring (exterior).

    ``coordinates`` is the GeoJSON ``Polygon.coordinates`` value — a list of
    rings where each ring is a list of [longitude, latitude] pairs.

    Returns True when (lat, lng) is inside (or on the boundary of) the
    exterior ring. Holes (inner rings at index >0) are ignored — we only care
    about the broad search area, not excluding pockets within it.
    """
    if not coordinates:
        return False
    ring = coordinates[0]  # exterior ring
    n = len(ring)
    if n < 3:
        return False

    inside = False
    # GeoJSON uses [lng, lat] order
    x, y = lng, lat
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-15) + xi):
            inside = not inside
        j = i
    return inside


def _passes_polygon(prop: Property, sp: SearchProfile) -> bool:
    """Return True when the property should not be excluded by polygon filter.

    If the profile has no polygon, or the property has no coordinates, the
    filter is considered inactive and True is returned (no restriction).
    """
    geojson: Any = sp.polygon_geojson
    if not geojson:
        return True  # no polygon set → no geo restriction

    if prop.latitude is None or prop.longitude is None:
        # Property not geocoded — cannot test; allow it through so we don't
        # penalise listings that haven't been geocoded yet.
        return True

    try:
        lat = float(prop.latitude)
        lng = float(prop.longitude)
        geotype = (geojson.get("type") or "").lower()
        coords = geojson.get("coordinates")
        if geotype != "polygon" or not coords:
            return True  # malformed / unsupported shape → no restriction
        return _point_in_polygon(lat, lng, coords)
    except Exception:  # noqa: BLE001 — never crash the scorer on bad geometry
        return True


def _within(value, lo, hi) -> bool | None:
    """True iff value falls in [lo, hi]. None when value is missing.

    If only one bound is set, only that side is enforced. Returns None when the
    profile sets no bound (caller treats this as "no preference" → full credit).
    """
    if lo is None and hi is None:
        return None
    if value is None:
        return False
    if lo is not None and value < lo:
        return False
    if hi is not None and value > hi:
        return False
    return True


def _buyer_budget(contact_id: int) -> Decimal | None:
    """B1 feedback: the evolving BuyerProfile's inferred budget, if any.

    Used to tighten/relax the price band when the explicit SearchProfile
    leaves it open — the profile *learned* a budget from behaviour even
    though the buyer never typed one into a wish-list.
    """
    try:
        from apps.contacts.models import BuyerProfile

        bp = (
            BuyerProfile.objects.filter(contact_id=contact_id)
            .only("budget_estimate")
            .first()
        )
    except Exception:  # noqa: BLE001 — scorer must work without B1
        return None
    return bp.budget_estimate if bp else None


def score_match(prop: Property, sp: SearchProfile) -> int:
    """Return 0-100. The cheap version: fixed weights, no LLM.

    When the search profile has no explicit price ceiling but the contact's
    evolving BuyerProfile (B1) inferred a budget, that estimate is used as a
    soft ceiling (+25% headroom) instead of giving free "no preference"
    credit — so a buyer who only ever looks at CHF 800k flats stops matching
    CHF 3M villas.
    """
    if not sp.is_active:
        return 0

    # E4 geometry gate: polygon filter wins; a property outside the search
    # polygon scores 0 regardless of attribute match.
    if not _passes_polygon(prop, sp):
        return 0

    weights = {
        "type": 25,
        "offer": 15,
        "place": 15,
        "price": 20,
        "rooms": 15,
        "surface": 10,
    }
    score = 0

    # property_type
    if sp.property_types:
        if prop.property_type in sp.property_types:
            score += weights["type"]
    else:
        score += weights["type"]  # no preference → credit

    # offer_type (sale / rent)
    if sp.offer_type:
        if prop.offer_type == sp.offer_type:
            score += weights["offer"]
    else:
        score += weights["offer"]

    # location: city OR zip overlap
    place_ok = False
    if sp.cities and prop.city and prop.city in sp.cities:
        place_ok = True
    if not place_ok and sp.zip_codes and prop.zip_code and prop.zip_code in sp.zip_codes:
        place_ok = True
    if not sp.cities and not sp.zip_codes:
        place_ok = True  # no preference
    if place_ok:
        score += weights["place"]

    # price — fall back to the B1-inferred budget when the wish-list is open
    eff_min = sp.min_price
    eff_max = sp.max_price
    used_budget = False
    if eff_max is None:
        learned = _buyer_budget(sp.contact_id)
        if learned is not None:
            eff_max = learned * Decimal("1.25")  # soft ceiling, some headroom
            used_budget = True
    price_check = _within(prop.price, eff_min, eff_max)
    if price_check is True:
        score += weights["price"]
    elif price_check is None and not used_budget:
        score += weights["price"]

    # rooms — handle Decimal vs Decimal
    rooms_min = sp.min_rooms
    rooms_max = sp.max_rooms
    rooms_check = _within(prop.rooms, rooms_min, rooms_max)
    if rooms_check is True:
        score += weights["rooms"]
    elif rooms_check is None:
        score += weights["rooms"]

    # living surface
    surf_check = _within(prop.living_surface, sp.min_living_surface, sp.max_living_surface)
    if surf_check is True:
        score += weights["surface"]
    elif surf_check is None:
        score += weights["surface"]

    return min(100, score)


def explanations(prop: Property, sp: SearchProfile) -> list[str]:
    """One short bullet per matched criterion. Used in the rationale fallback."""
    bullets: list[str] = []
    if sp.property_types and prop.property_type in sp.property_types:
        bullets.append(f"matches property type ({prop.property_type})")
    if sp.offer_type and sp.offer_type == prop.offer_type:
        bullets.append(f"{sp.offer_type} aligned")
    if sp.cities and prop.city in sp.cities:
        bullets.append(f"in preferred city ({prop.city})")
    if sp.max_price and prop.price and prop.price <= sp.max_price:
        bullets.append("within budget")
    if sp.min_rooms and prop.rooms and prop.rooms >= sp.min_rooms:
        bullets.append(f"{prop.rooms} rooms ≥ wishlist min")
    if sp.min_living_surface and prop.living_surface and prop.living_surface >= sp.min_living_surface:
        bullets.append(f"{prop.living_surface} m² ≥ wishlist min")
    return bullets


def compute_matches(prop: Property, *, min_score: int = 50, limit: int = 50):
    """Score this property against every active search-profile in the same agency.

    Returns a sorted list of (search_profile, score) tuples.
    """
    profiles = (
        SearchProfile.objects.filter(
            is_active=True, contact__agency_id=prop.agency_id
        )
        .select_related("contact")
    )
    out: list[tuple[SearchProfile, int]] = []
    for sp in profiles:
        s = score_match(prop, sp)
        if s >= min_score:
            out.append((sp, s))
    out.sort(key=lambda pair: pair[1], reverse=True)
    return out[:limit]


def coerce_decimal(v) -> Decimal | None:
    if v is None:
        return None
    return Decimal(str(v))
