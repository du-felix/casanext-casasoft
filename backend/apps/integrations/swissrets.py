"""SwissRETS JSON serializer for Casanext Property objects.

SwissRETS is an open, publicly documented standard maintained by Qualipool
(https://www.swissrets.ch / https://github.com/qualipool/swissrets).
The REST import-gateway shape is published at
https://github.com/scout24ch/swissrets-api-definition.

One serializer feeds all three major Swiss portals (ImmoScout24, Homegate,
Newhome) because they all share the SwissRETS ingest path.  The agency's
own publisher credentials (publisher_id, api_key, gateway_url) are supplied
per-portal in IntegrationCredential.config_json — this module never touches
credentials.

Usage
-----
    from apps.integrations.swissrets import build_document
    doc = build_document(property_instance)   # → dict ready for json.dumps
"""

from __future__ import annotations

import datetime
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from apps.properties.models import Property

# ---------------------------------------------------------------------------
# SwissRETS type maps
# ---------------------------------------------------------------------------

_OFFER_TYPE_MAP = {
    "sale": "sell",
    "rent": "rent",
}

_PROPERTY_TYPE_MAP = {
    "apartment": "APARTMENT",
    "house": "HOUSE",
    "villa": "HOUSE",
    "loft": "LOFT",
    "studio": "STUDIO",
    "office": "OFFICE",
    "retail": "SHOP",
    "land": "PLOT",
    "parking": "PARKING",
    "commercial": "OFFICE",
    "industrial": "FACTORY",
    "other": "OTHER",
}

_STATUS_MAP = {
    "active": "active",
    "reserved": "reserved",
    "sold": "sold",
    "rented": "rented",
    "draft": "inactive",
    "withdrawn": "inactive",
    "archived": "inactive",
}


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------


def build_document(prop: "Property") -> dict[str, Any]:
    """Return a SwissRETS-shaped JSON document for *prop*.

    The returned dict can be POSTed directly to a portal's import-gateway
    endpoint.  It follows the SwissRETS JSON schema v4.x used by the
    scout24ch REST gateway.

    Only fields present on the Casanext ``Property`` model are populated;
    everything else is omitted (portals treat absent optional fields as
    unset, which is correct — never send placeholder zeros for unknown
    values in a real-estate listing).
    """
    agency = prop.agency

    doc: dict[str, Any] = {
        "version": "4.0",
        "object": {
            "id": str(prop.id),
            "internalId": prop.reference,
            "status": _STATUS_MAP.get(prop.status, "inactive"),
            "offerType": _OFFER_TYPE_MAP.get(prop.offer_type, "sell"),
            "type": _PROPERTY_TYPE_MAP.get(prop.property_type, "OTHER"),
            "title": _multilang(prop.title, prop.title_translations),
            "description": _multilang(prop.description, prop.description_translations),
            "address": _build_address(prop),
            "pricing": _build_pricing(prop),
        },
        "publisher": {
            "id": agency.sia_number or str(agency.id),
            "name": agency.name,
        },
    }

    # Surface / room details (omit None fields)
    features: dict[str, Any] = {}
    if prop.rooms is not None:
        features["numberOfRooms"] = float(prop.rooms)
    if prop.bedrooms is not None:
        features["numberOfBedrooms"] = prop.bedrooms
    if prop.bathrooms is not None:
        features["numberOfBathrooms"] = prop.bathrooms
    if prop.living_surface is not None:
        features["livingArea"] = prop.living_surface
    if prop.floor_surface is not None:
        features["floorArea"] = prop.floor_surface
    if prop.plot_surface is not None:
        features["plotArea"] = prop.plot_surface
    if prop.volume is not None:
        features["cubature"] = prop.volume
    if prop.floor is not None:
        features["floor"] = prop.floor
    if prop.floors_total is not None:
        features["numberOfFloors"] = prop.floors_total
    if prop.year_built is not None:
        features["yearBuilt"] = prop.year_built
    if prop.year_renovated is not None:
        features["yearRenovated"] = prop.year_renovated

    # Boolean amenities
    if prop.has_balcony:
        features["balcony"] = True
    if prop.has_terrace:
        features["terrace"] = True
    if prop.has_garden:
        features["garden"] = True
    if prop.has_garage:
        features["garage"] = True
    if prop.parking_spaces:
        features["parkingSpaces"] = prop.parking_spaces
    if prop.has_elevator:
        features["lift"] = True
    if prop.has_basement:
        features["cellar"] = True
    if prop.is_furnished:
        features["furnished"] = True
    if prop.pets_allowed:
        features["petsAllowed"] = True
    if prop.wheelchair_accessible:
        features["wheelchairAccessible"] = True

    if prop.energy_certificate:
        features["energyLabel"] = prop.energy_certificate
    if prop.heating_type:
        features["heatingType"] = prop.heating_type

    if features:
        doc["object"]["features"] = features

    # Availability
    if prop.available_from:
        doc["object"]["availableFrom"] = prop.available_from.isoformat()

    # Media attachments
    media = list(prop.media.all().order_by("sort_order", "id"))
    if media:
        doc["object"]["attachments"] = _build_attachments(media)

    # Agency contact details
    doc["publisher"]["contact"] = {
        "name": agency.name,
        "email": agency.email or "",
        "phone": agency.phone or "",
    }

    return doc


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------


def _multilang(default: str, translations: dict) -> dict[str, str]:
    """Produce a SwissRETS multilingual text block.

    SwissRETS expects: {"de": "...", "fr": "...", "it": "...", "en": "..."}.
    We emit whatever languages are populated; 'de' always falls back to the
    plain (non-translated) field value.
    """
    result: dict[str, str] = {}
    if default:
        result["de"] = default  # default language is German
    for lang, text in (translations or {}).items():
        if text:
            result[lang] = text
    return result or {"de": ""}


def _build_address(prop: "Property") -> dict[str, Any]:
    addr: dict[str, Any] = {
        "city": prop.city,
        "zipCode": prop.zip_code,
        "countryCode": prop.country or "CH",
    }
    if prop.street:
        addr["street"] = prop.street
    if prop.street_number:
        addr["streetNumber"] = prop.street_number
    if prop.region:
        addr["region"] = prop.region
    if prop.latitude is not None:
        addr["geo"] = {
            "lat": float(prop.latitude),
            "lng": float(prop.longitude),
        }
    if prop.address_hidden:
        addr["geoAccuracy"] = "city"  # hide precise location on portal
    return addr


def _build_pricing(prop: "Property") -> dict[str, Any]:
    pricing: dict[str, Any] = {
        "currency": prop.currency or "CHF",
    }
    if prop.price_on_request:
        pricing["priceOnRequest"] = True
    elif prop.price is not None:
        pricing["rent" if prop.offer_type == "rent" else "selling"] = float(prop.price)
    if prop.extra_costs is not None:
        pricing["extraCosts"] = float(prop.extra_costs)
    if prop.deposit is not None and prop.offer_type == "rent":
        pricing["deposit"] = float(prop.deposit)
    return pricing


def _build_attachments(media_qs) -> list[dict[str, Any]]:
    _kind_map = {
        "photo": "IMAGE",
        "floorplan": "FLOOR_PLAN",
        "document": "DOCUMENT",
        "video": "VIDEO",
        "tour": "VIRTUAL_TOUR",
    }
    attachments = []
    for m in media_qs:
        att: dict[str, Any] = {
            "type": _kind_map.get(m.kind, "IMAGE"),
            "url": m.url,
        }
        if m.title:
            att["title"] = m.title
        if m.is_primary:
            att["isPrimary"] = True
        attachments.append(att)
    return attachments
