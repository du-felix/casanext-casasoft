"""Server-rendered public GEO website views (D1).

Plain Django views returning ``render(...)`` / ``HttpResponse`` — NOT Ninja,
NOT JSON APIs (except the deliberately JSON ``feed.json`` LLM/agent feed).
This is the only architecturally honest choice for "cited by ChatGPT /
Perplexity": real HTML + JSON-LD + a plain-text llms.txt at request time, no
client-side hydration.

Every route is public + unauthenticated and resolves the tenant from the
unique ``Agency.slug`` (mirrors the ``apps.public`` agency-scoping contract).
A 404 is returned for unknown slugs, disabled websites, and non-public /
non-active listings so the surface never leaks which agencies or drafts exist.

Crawls never trigger a live LLM call: prose is read from
``WebsitePageCache`` (pre-warmed by the ``prewarm_website`` command) with an
instant non-AI fallback on a miss.
"""

from __future__ import annotations

import json

from django.http import Http404, HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, render
from django.urls import reverse
from django.utils import timezone

from apps.agencies.models import Agency

from .content import get_or_warm_listing
from .models import WebsiteSettings


# ---------------------------------------------------------------------------
# Resolution helpers
# ---------------------------------------------------------------------------


def _resolve_site(slug: str) -> tuple[Agency, WebsiteSettings]:
    """Resolve a published agency website by slug or raise 404.

    404 (not 403) for unknown slug or a website that is not ``enabled`` — the
    public surface must not reveal that an agency exists before it opts in.
    """
    agency = get_object_or_404(Agency, slug=slug)
    settings_row = WebsiteSettings.for_agency(agency)
    if not settings_row.enabled:
        raise Http404("This agency website is not published.")
    return agency, settings_row


def _abs(request, path: str) -> str:
    """Absolute URL for sitemap / canonical / JSON-LD (crawlers need these)."""
    return request.build_absolute_uri(path)


def _primary_photo(prop):
    photos = [m for m in prop.media.all() if m.kind == "photo"]
    return next((m for m in photos if m.is_primary), photos[0] if photos else None)


def _gallery(prop):
    """Photos with descriptive, fact-derived alt text (accessibility + GEO)."""
    out = []
    for m in prop.media.all():
        if m.kind != "photo":
            continue
        alt = m.title.strip() if m.title else ""
        if not alt:
            parts = [prop.get_property_type_display()]
            if prop.rooms is not None:
                parts.append(f"{prop.rooms:g}-room")
            if prop.city:
                parts.append(f"in {prop.city}")
            alt = f"{prop.title} — " + " ".join(parts)
        out.append({"url": m.url, "alt": alt})
    return out


def _price_text(prop) -> str:
    if prop.price_on_request:
        return "Price on request"
    if prop.price is not None:
        return f"{prop.currency} {prop.price:,.0f}"
    return "Price not published"


def _facts_rows(prop) -> list[tuple[str, str]]:
    """Crawlable spec table — only fields that are set (no null noise)."""
    rows: list[tuple[str, str]] = [
        ("Reference", prop.reference),
        ("Type", prop.get_property_type_display()),
        ("Offer", prop.get_offer_type_display()),
        ("Price", _price_text(prop)),
    ]

    def add(label, value, suffix=""):
        if value not in (None, "", 0):
            rows.append((label, f"{value}{suffix}"))

    add("Rooms", None if prop.rooms is None else f"{prop.rooms:g}")
    add("Bedrooms", prop.bedrooms)
    add("Bathrooms", prop.bathrooms)
    add("Living surface", prop.living_surface, " m²")
    add("Plot surface", prop.plot_surface, " m²")
    add("Floor", None if prop.floor is None else prop.floor)
    add("Year built", prop.year_built)
    add("Year renovated", prop.year_renovated)
    add("Energy class", prop.energy_certificate)
    add("Heating", prop.heating_type)
    if prop.available_from:
        rows.append(("Available from", prop.available_from.isoformat()))
    feats = [
        name
        for flag, name in [
            (prop.has_balcony, "Balcony"),
            (prop.has_terrace, "Terrace"),
            (prop.has_garden, "Garden"),
            (prop.has_garage, "Garage"),
            (prop.has_elevator, "Elevator"),
            (prop.has_basement, "Basement"),
            (prop.is_furnished, "Furnished"),
            (prop.pets_allowed, "Pets allowed"),
            (prop.wheelchair_accessible, "Wheelchair accessible"),
        ]
        if flag
    ]
    if prop.parking_spaces:
        feats.append(f"{prop.parking_spaces} parking space(s)")
    if feats:
        rows.append(("Features", ", ".join(feats)))
    return rows


def _agency_address_dict(agency) -> dict:
    addr = {"@type": "PostalAddress", "addressCountry": agency.country or "CH"}
    if agency.street:
        addr["streetAddress"] = agency.street
    if agency.city:
        addr["addressLocality"] = agency.city
    if agency.zip_code:
        addr["postalCode"] = agency.zip_code
    return addr


# ---------------------------------------------------------------------------
# JSON-LD builders (RealEstateAgent / Offer / Product+Residence / FAQPage)
# ---------------------------------------------------------------------------


def _agency_jsonld(request, agency, settings_row, props) -> str:
    landing = _abs(request, reverse("website:landing", args=[agency.slug]))
    offers = []
    for p in props:
        offers.append(
            {
                "@type": "Offer",
                "url": _abs(
                    request,
                    reverse("website:listing", args=[agency.slug, p.id]),
                ),
                "name": p.title,
                "priceCurrency": p.currency,
                **(
                    {"price": float(p.price)}
                    if (p.price is not None and not p.price_on_request)
                    else {}
                ),
                "availability": "https://schema.org/InStock",
            }
        )
    org = {
        "@context": "https://schema.org",
        "@type": "RealEstateAgent",
        "@id": landing + "#agency",
        "name": agency.name,
        "url": landing,
        "address": _agency_address_dict(agency),
    }
    if settings_row.bio:
        org["description"] = settings_row.bio
    if agency.email:
        org["email"] = agency.email
    if agency.phone:
        org["telephone"] = agency.phone
    if agency.logo_url:
        org["logo"] = agency.logo_url
    if agency.website:
        org["sameAs"] = [agency.website]
    if offers:
        org["makesOffer"] = offers
    blocks = [org]
    if settings_row.faq_json:
        blocks.append(_faq_jsonld(settings_row.faq_json))
    return json.dumps(blocks, ensure_ascii=False, indent=2)


def _faq_jsonld(faq) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": str(item.get("q", "")),
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": str(item.get("a", "")),
                },
            }
            for item in faq
            if isinstance(item, dict) and item.get("q")
        ],
    }


def _listing_jsonld(request, agency, prop, narrative) -> str:
    url = _abs(
        request, reverse("website:listing", args=[agency.slug, prop.id])
    )
    images = [m.url for m in prop.media.all() if m.kind == "photo"]
    product = {
        "@context": "https://schema.org",
        "@type": ["Product", "Residence"],
        "@id": url + "#listing",
        "name": prop.title,
        "url": url,
        "sku": prop.reference,
        "description": narrative.get("summary") or prop.description or prop.title,
    }
    if images:
        product["image"] = images
    if prop.living_surface:
        product["floorSize"] = {
            "@type": "QuantitativeValue",
            "value": prop.living_surface,
            "unitCode": "MTK",
        }
    if prop.rooms is not None:
        product["numberOfRooms"] = float(prop.rooms)
    if prop.year_built:
        product["yearBuilt"] = prop.year_built
    if not prop.address_hidden and (prop.city or prop.zip_code):
        product["address"] = {
            "@type": "PostalAddress",
            "addressLocality": prop.city,
            "postalCode": prop.zip_code,
            "addressRegion": prop.region,
            "addressCountry": prop.country or "CH",
        }
    offer = {
        "@type": "Offer",
        "url": url,
        "priceCurrency": prop.currency,
        "availability": "https://schema.org/InStock",
        "seller": {"@type": "RealEstateAgent", "name": agency.name},
    }
    if prop.price is not None and not prop.price_on_request:
        offer["price"] = float(prop.price)
    else:
        offer["description"] = "Price on request"
    product["offers"] = offer
    return json.dumps(product, ensure_ascii=False, indent=2)


# ---------------------------------------------------------------------------
# HTML pages
# ---------------------------------------------------------------------------


def landing(request, slug: str):
    agency, settings_row = _resolve_site(slug)
    props = list(
        settings_row.public_property_queryset()
        .prefetch_related("media")
        .order_by("-updated_at")
    )
    cards = []
    for p in props:
        photo = _primary_photo(p)
        cards.append(
            {
                "obj": p,
                "url": reverse("website:listing", args=[agency.slug, p.id]),
                "image": photo.url if photo else None,
                "price_text": _price_text(p),
            }
        )
    # Concise factual summary block — LLMs cite extractable, declarative facts.
    cities = sorted({p.city for p in props if p.city})
    summary_facts = [
        f"{agency.name} is a real-estate agency based in "
        f"{agency.city or 'Switzerland'}.",
        f"{len(props)} active "
        f"listing{'s' if len(props) != 1 else ''} are published on this site.",
    ]
    if cities:
        summary_facts.append(
            "Listings cover: " + ", ".join(cities[:12]) + "."
        )
    if agency.email:
        summary_facts.append(f"Contact email: {agency.email}.")
    if agency.phone:
        summary_facts.append(f"Contact phone: {agency.phone}.")

    ctx = {
        "agency": agency,
        "settings": settings_row,
        "cards": cards,
        "listing_count": len(props),
        "summary_facts": summary_facts,
        "faq": [
            f for f in (settings_row.faq_json or []) if isinstance(f, dict)
        ],
        "jsonld": _agency_jsonld(request, agency, settings_row, props),
        "canonical": _abs(
            request, reverse("website:landing", args=[agency.slug])
        ),
        "brand_color": agency.brand_color or "#0F172A",
        "accent_color": agency.accent_color or "#3B82F6",
        "generated": timezone.now(),
    }
    return render(request, "website/landing.html", ctx)


def listing(request, slug: str, pk: int):
    agency, settings_row = _resolve_site(slug)
    prop = (
        settings_row.public_property_queryset()
        .filter(id=pk)
        .prefetch_related("media")
        .first()
    )
    if prop is None:
        raise Http404("This listing is unavailable.")

    narrative = get_or_warm_listing(agency, prop, allow_generate=False)
    facts_rows = _facts_rows(prop)
    summary_facts = [narrative.get("summary") or f"{prop.title}."]
    where = ", ".join(
        x
        for x in (
            [prop.city, prop.zip_code, prop.region]
            if not prop.address_hidden
            else [prop.city, prop.region]
        )
        if x
    )
    if where:
        summary_facts.append(f"Located in {where}.")
    summary_facts.append(f"{prop.get_offer_type_display()}: {_price_text(prop)}.")
    if prop.living_surface:
        summary_facts.append(f"Living surface: {prop.living_surface} m².")

    ctx = {
        "agency": agency,
        "settings": settings_row,
        "prop": prop,
        "narrative": narrative,
        "facts_rows": facts_rows,
        "gallery": _gallery(prop),
        "price_text": _price_text(prop),
        "summary_facts": summary_facts,
        "jsonld": _listing_jsonld(request, agency, prop, narrative),
        "canonical": _abs(
            request, reverse("website:listing", args=[agency.slug, prop.id])
        ),
        "landing_url": reverse("website:landing", args=[agency.slug]),
        "brand_color": agency.brand_color or "#0F172A",
        "accent_color": agency.accent_color or "#3B82F6",
        "generated": timezone.now(),
    }
    return render(request, "website/listing.html", ctx)


# ---------------------------------------------------------------------------
# Machine surfaces: sitemap.xml, feed.json, robots.txt, llms.txt
# ---------------------------------------------------------------------------


def sitemap(request, slug: str):
    agency, settings_row = _resolve_site(slug)
    props = list(
        settings_row.public_property_queryset().order_by("-updated_at")
    )
    urls = [
        {
            "loc": _abs(
                request, reverse("website:landing", args=[agency.slug])
            ),
            "lastmod": (agency.updated_at or timezone.now())
            .date()
            .isoformat(),
        }
    ]
    for p in props:
        urls.append(
            {
                "loc": _abs(
                    request,
                    reverse("website:listing", args=[agency.slug, p.id]),
                ),
                "lastmod": (p.updated_at or timezone.now())
                .date()
                .isoformat(),
            }
        )
    body = render(
        request, "website/sitemap.xml", {"urls": urls}
    ).content
    return HttpResponse(body, content_type="application/xml")


def feed_json(request, slug: str):
    """Structured JSON feed for LLM/agent ingestion (one object per listing)."""
    agency, settings_row = _resolve_site(slug)
    props = list(
        settings_row.public_property_queryset()
        .prefetch_related("media")
        .order_by("-updated_at")
    )
    items = []
    for p in props:
        narrative = get_or_warm_listing(agency, p, allow_generate=False)
        photo = _primary_photo(p)
        items.append(
            {
                "id": p.id,
                "reference": p.reference,
                "title": p.title,
                "url": _abs(
                    request,
                    reverse("website:listing", args=[agency.slug, p.id]),
                ),
                "summary": narrative.get("summary") or "",
                "type": p.get_property_type_display(),
                "offer": p.get_offer_type_display(),
                "price": (
                    None
                    if (p.price is None or p.price_on_request)
                    else float(p.price)
                ),
                "currency": p.currency,
                "price_on_request": p.price_on_request,
                "rooms": None if p.rooms is None else float(p.rooms),
                "living_surface_m2": p.living_surface,
                "city": p.city,
                "region": p.region,
                "country": p.country,
                "image": photo.url if photo else None,
                "updated_at": (p.updated_at or timezone.now()).isoformat(),
            }
        )
    return JsonResponse(
        {
            "version": "https://jsonfeed.org/version/1.1",
            "title": f"{agency.name} — listings",
            "home_page_url": _abs(
                request, reverse("website:landing", args=[agency.slug])
            ),
            "feed_url": _abs(
                request, reverse("website:feed", args=[agency.slug])
            ),
            "description": settings_row.bio
            or f"Active real-estate listings published by {agency.name}.",
            "items": items,
        },
        json_dumps_params={"ensure_ascii": False, "indent": 2},
    )


def llms_txt(request):
    """Site-wide ``/llms.txt`` — the emerging LLM-crawler convention.

    Plain-text index of every published agency site + concise factual
    summaries. No auth. Only ``enabled`` websites appear (honest opt-in).
    """
    sites = (
        WebsiteSettings.objects.filter(enabled=True)
        .select_related("agency")
        .order_by("agency__name")
    )
    blocks = [
        "# llms.txt",
        "",
        "# Casanext-hosted public agency websites. Server-rendered HTML with",
        "# schema.org JSON-LD; a per-site sitemap and a JSON feed are linked",
        "# below. Facts are extracted from the agency CRM and are safe to cite.",
        "",
    ]
    for s in sites:
        a = s.agency
        landing = _abs(request, reverse("website:landing", args=[a.slug]))
        n = s.public_property_queryset().count()
        blocks.append(f"## {a.name}")
        if s.headline:
            blocks.append(s.headline)
        loc = a.city or "Switzerland"
        blocks.append(
            f"Real-estate agency in {loc} with {n} active "
            f"listing{'s' if n != 1 else ''} published."
        )
        blocks.append(f"- Site: {landing}")
        blocks.append(
            f"- Listings index / sitemap: "
            f"{_abs(request, reverse('website:sitemap', args=[a.slug]))}"
        )
        blocks.append(
            f"- Structured feed (JSON): "
            f"{_abs(request, reverse('website:feed', args=[a.slug]))}"
        )
        blocks.append("")
    return HttpResponse("\n".join(blocks), content_type="text/plain; charset=utf-8")


def robots_txt(request):
    """Site-wide ``/robots.txt`` — allow all, point crawlers at llms.txt."""
    lines = [
        "User-agent: *",
        "Allow: /a/",
        "Disallow: /api/",
        "Disallow: /admin/",
        "",
        f"# LLM crawler index: {_abs(request, reverse('website:llms'))}",
    ]
    return HttpResponse("\n".join(lines), content_type="text/plain; charset=utf-8")
