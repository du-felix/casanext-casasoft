"""Public SwissRETS feed endpoints (G1 — Data Gateway).

UNAUTHENTICATED, read-only, agency-scoped by slug.
Rate-limited via apps.public.throttle.

Registered in casanext/api.py at prefix ``/feed`` WITHOUT auth:
    api.add_router("/feed", feed_router)

Two formats are served for portals that use a pull-feed ingest model
(e.g. revolutionSCREEN, any portal that prefers polling over push):

  GET /feed/{agency_slug}/properties.swissrets.json
      Returns the full SwissRETS JSON collection for all active+published
      properties of the agency.

  GET /feed/{agency_slug}/properties.swissrets.xml
      Returns the same data as a faithful XML rendering of the SwissRETS
      JSON document (root <feed>, one <object> per property).

Both endpoints:
- Only expose properties with status in {active, reserved} AND is_published=True.
- Use the same build_document() serialiser as the portal push adapters.
- Are agency-scoped — cross-tenant data never leaks.
- Are rate-limited at 30 req/60 s per IP (feeds are meant to be polled on
  a schedule, not hammered; the limit is generous for any reasonable cron).
"""

from __future__ import annotations

import json
import xml.etree.ElementTree as ET
from xml.dom import minidom

from django.http import HttpRequest, HttpResponse
from django.shortcuts import get_object_or_404
from ninja import Router

from apps.agencies.models import Agency
from apps.properties.models import Property, PropertyStatus
from apps.public.throttle import throttle

from .swissrets import build_document

feed_router = Router(tags=["feed"])

# Only these statuses go into the public feed.
_FEED_STATUSES = {PropertyStatus.ACTIVE, PropertyStatus.RESERVED}


def _feed_qs(agency: Agency):
    """Return the publishable properties for ``agency``."""
    return (
        agency.properties.filter(status__in=_FEED_STATUSES, is_published=True)
        .prefetch_related("media")
        .select_related("agency")
        .order_by("-updated_at")
    )


# ---------------------------------------------------------------------------
# JSON feed
# ---------------------------------------------------------------------------


@feed_router.get("/{agency_slug}/properties.swissrets.json")
def swissrets_json_feed(request: HttpRequest, agency_slug: str):
    """SwissRETS JSON feed — returns a ``application/json`` response.

    The response body is a JSON object with a ``listings`` array; each entry
    is a SwissRETS document as produced by ``build_document()``.
    """
    throttle(request, "feed-json", limit=30, window=60)
    agency = get_object_or_404(Agency, slug=agency_slug)
    qs = _feed_qs(agency)
    listings = [build_document(prop) for prop in qs]
    payload = {
        "feedVersion": "1.0",
        "agencySlug": agency_slug,
        "count": len(listings),
        "listings": listings,
    }
    body = json.dumps(payload, ensure_ascii=False, default=str)
    return HttpResponse(body, content_type="application/json; charset=utf-8")


# ---------------------------------------------------------------------------
# XML feed
# ---------------------------------------------------------------------------


def _prop_to_xml(doc: dict, parent: ET.Element) -> None:
    """Append a <object> element for ``doc`` under ``parent``."""
    obj_node = ET.SubElement(parent, "object")
    obj = doc.get("object", {})

    # Core fields
    for key in ("id", "internalId", "status", "offerType", "type", "availableFrom"):
        if key in obj:
            ET.SubElement(obj_node, key).text = str(obj[key])

    # Multilingual text blocks
    for block_key in ("title", "description"):
        if block_key in obj:
            block_node = ET.SubElement(obj_node, block_key)
            for lang, text in obj[block_key].items():
                ET.SubElement(block_node, lang).text = text

    # Address
    addr = obj.get("address", {})
    if addr:
        addr_node = ET.SubElement(obj_node, "address")
        for k, v in addr.items():
            if k == "geo":
                geo_node = ET.SubElement(addr_node, "geo")
                ET.SubElement(geo_node, "lat").text = str(v.get("lat", ""))
                ET.SubElement(geo_node, "lng").text = str(v.get("lng", ""))
            else:
                ET.SubElement(addr_node, k).text = str(v)

    # Pricing
    pricing = obj.get("pricing", {})
    if pricing:
        pricing_node = ET.SubElement(obj_node, "pricing")
        for k, v in pricing.items():
            ET.SubElement(pricing_node, k).text = str(v)

    # Features
    features = obj.get("features", {})
    if features:
        feat_node = ET.SubElement(obj_node, "features")
        for k, v in features.items():
            ET.SubElement(feat_node, k).text = str(v)

    # Attachments
    attachments = obj.get("attachments", [])
    if attachments:
        atts_node = ET.SubElement(obj_node, "attachments")
        for att in attachments:
            att_node = ET.SubElement(atts_node, "attachment")
            for k, v in att.items():
                ET.SubElement(att_node, k).text = str(v)

    # Publisher
    pub = doc.get("publisher", {})
    if pub:
        pub_node = ET.SubElement(obj_node, "publisher")
        for k, v in pub.items():
            if isinstance(v, dict):
                sub = ET.SubElement(pub_node, k)
                for ck, cv in v.items():
                    ET.SubElement(sub, ck).text = str(cv)
            else:
                ET.SubElement(pub_node, k).text = str(v)


@feed_router.get("/{agency_slug}/properties.swissrets.xml")
def swissrets_xml_feed(request: HttpRequest, agency_slug: str):
    """SwissRETS XML feed — returns an ``application/xml`` response.

    The XML schema mirrors the SwissRETS JSON structure.  Each property is
    rendered as an ``<object>`` element under the ``<feed>`` root.
    """
    throttle(request, "feed-xml", limit=30, window=60)
    agency = get_object_or_404(Agency, slug=agency_slug)
    qs = _feed_qs(agency)

    root = ET.Element("feed")
    root.set("feedVersion", "1.0")
    root.set("agencySlug", agency_slug)

    for prop in qs:
        doc = build_document(prop)
        _prop_to_xml(doc, root)

    # Pretty-print via minidom
    raw = ET.tostring(root, encoding="unicode")
    pretty = minidom.parseString(raw).toprettyxml(indent="  ")
    # Strip the default <?xml ...?> declaration and re-add our own
    lines = pretty.split("\n")
    if lines and lines[0].startswith("<?xml"):
        lines = lines[1:]
    xml_body = '<?xml version="1.0" encoding="UTF-8"?>\n' + "\n".join(lines)

    return HttpResponse(xml_body, content_type="application/xml; charset=utf-8")
