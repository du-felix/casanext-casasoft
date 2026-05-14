"""Deterministic property × search-profile scorer.

Pure DB logic — works with or without AI credentials. When AI is configured the
endpoint optionally appends LLM-written rationales on top of the score.
"""

from decimal import Decimal

from apps.contacts.models import SearchProfile
from apps.properties.models import Property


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


def score_match(prop: Property, sp: SearchProfile) -> int:
    """Return 0-100. The cheap version: fixed weights, no LLM."""
    if not sp.is_active:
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

    # price
    price_check = _within(prop.price, sp.min_price, sp.max_price)
    if price_check is True:
        score += weights["price"]
    elif price_check is None:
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
