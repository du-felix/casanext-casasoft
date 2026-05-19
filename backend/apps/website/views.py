"""Public server-rendered views for agency GEO/LLM-friendly sites (D1).

These are classic Django template views — NOT Ninja/JSON.
Mounted at /a/<slug>/ so they are fully crawlable by search engines and LLM
crawlers (ChatGPT, Perplexity, etc.) without client-side JavaScript execution.

URL layout:
  /a/<slug>/                          agency landing
  /a/<slug>/listing/<id>/             single listing
  /a/<slug>/sitemap.xml               per-agency sitemap
  /a/<slug>/feed.json                 JSON feed for aggregators
  /a/<slug>/llms.txt                  plain-text LLM index
  /robots.txt                         global robots file (at root)
"""

import json
from datetime import datetime

from django.http import Http404, HttpRequest, HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, render
from django.views.decorators.cache import cache_control
from django.views.decorators.http import require_GET

from apps.agencies.models import Agency
from apps.projects.models import Project
from apps.properties.models import Property, PropertyMedia, PropertyStatus

from .models import WebsiteConfig, WebsitePageCache, WebsiteTheme


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _theme_context(agency: Agency) -> dict:
    """Return G3 WebsiteTheme vars for template context.

    Additive — falls back to empty strings when no theme row exists.
    The base.html template consumes these with sensible --clay fallbacks.
    """
    try:
        theme = agency.website_theme  # OneToOne reverse accessor
        return {
            "theme_accent": theme.accent,
            "theme_font": theme.font,
            "theme_layout": theme.layout,
            "theme_hero_copy": theme.hero_copy,
        }
    except WebsiteTheme.DoesNotExist:
        pass
    return {"theme_accent": "", "theme_font": "geist", "theme_layout": "grid", "theme_hero_copy": ""}


def _get_agency_and_config(slug: str) -> tuple[Agency, WebsiteConfig]:
    """Return (agency, config) or raise 404 if not found / not public."""
    agency = get_object_or_404(Agency, slug=slug)
    try:
        cfg = agency.website_config
    except WebsiteConfig.DoesNotExist:
        raise Http404("Agency website not enabled")
    if not cfg.is_public:
        raise Http404("Agency website not enabled")
    return agency, cfg


def _public_listings(agency: Agency):
    """Return published, active listings for an agency."""
    return (
        Property.objects.filter(
            agency=agency,
            status=PropertyStatus.ACTIVE,
            is_published=True,
        )
        .prefetch_related("media")
        .order_by("-updated_at")
    )


def _primary_photo(prop: Property) -> str:
    """Return the URL of the primary photo, or empty string."""
    primary = prop.media.filter(kind=PropertyMedia.Kind.PHOTO, is_primary=True).first()
    if primary:
        return primary.url
    first = prop.media.filter(kind=PropertyMedia.Kind.PHOTO).first()
    return first.url if first else ""


def _listing_photos(prop: Property) -> list[dict]:
    """Return ordered list of {url, title} for all photos."""
    return [
        {"url": m.url, "title": m.title or prop.title}
        for m in prop.media.filter(kind=PropertyMedia.Kind.PHOTO).order_by("sort_order", "id")
    ]


def _format_price(prop: Property) -> str:
    if prop.price_on_request:
        return "Preis auf Anfrage"
    if prop.price:
        formatted = f"{int(prop.price):,}".replace(",", "’")  # Swiss thousand separator
        return f"{prop.currency} {formatted}"
    return ""


def _listing_summary(prop: Property, agency: Agency) -> str:
    """Build a one-paragraph factual summary for /llms.txt and page cache.

    NOTE: No LLM is called here. This is a deterministic formatter.
    The seam for AI-enriched prose is WebsitePageCache.prose_json — see models.py.
    """
    parts = [prop.title]
    if prop.property_type:
        parts.append(prop.get_property_type_display())
    if prop.rooms:
        parts.append(f"{prop.rooms} rooms")
    if prop.living_surface:
        parts.append(f"{prop.living_surface} m²")
    if prop.city:
        parts.append(f"in {prop.city}")
    if prop.zip_code:
        parts.append(f"({prop.zip_code})")
    price = _format_price(prop)
    if price:
        parts.append(f"— {price}")
    parts.append(f"listed by {agency.name}")
    if prop.description:
        short = prop.description[:200].strip()
        if len(prop.description) > 200:
            short += "…"
        return " ".join(parts) + ". " + short
    return " ".join(parts) + "."


def _get_or_build_prose(prop: Property, agency: Agency) -> str:
    """Return neighborhood/description prose for a listing page.

    Priority:
    1. WebsitePageCache.prose_json['neutral'] — AI-enriched text (populated by
       warm_website_cache if an AI provider is configured; that is a SEPARATE
       team's deliverable per the D1 spec).
    2. Property.description — always available, always factual.
    """
    try:
        cache = WebsitePageCache.objects.get(
            agency=agency,
            path=f"/a/{agency.slug}/listing/{prop.pk}/",
        )
        if cache.prose_json and cache.prose_json.get("neutral"):
            return cache.prose_json["neutral"]
    except WebsitePageCache.DoesNotExist:
        pass
    # Fall back to the listing's own description (no invented text).
    return prop.description


# ---------------------------------------------------------------------------
# Views
# ---------------------------------------------------------------------------

@require_GET
@cache_control(max_age=300)
def agency_landing(request: HttpRequest, slug: str) -> HttpResponse:
    """Agency landing page: bio, active listings grid, JSON-LD, FAQ."""
    agency, cfg = _get_agency_and_config(slug)
    listings = list(_public_listings(agency)[:50])

    # Build JSON-LD for structured data
    jsonld_agent = {
        "@context": "https://schema.org",
        "@type": "RealEstateAgent",
        "name": agency.name,
        "url": request.build_absolute_uri(f"/a/{slug}/"),
        "telephone": agency.phone or None,
        "email": agency.email or None,
        "address": {
            "@type": "PostalAddress",
            "streetAddress": f"{agency.street}",
            "addressLocality": agency.city,
            "postalCode": agency.zip_code,
            "addressCountry": agency.country,
        } if agency.city else None,
        "logo": agency.logo_url or None,
        "hasOfferCatalog": {
            "@type": "OfferCatalog",
            "name": f"Listings by {agency.name}",
            "numberOfItems": len(listings),
        },
    }
    # Remove None values for cleaner JSON-LD
    jsonld_agent = {k: v for k, v in jsonld_agent.items() if v is not None}

    # Build FAQ JSON-LD if configured
    faq_items = cfg.faq_json or []
    jsonld_faq = None
    if faq_items:
        jsonld_faq = {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {
                    "@type": "Question",
                    "name": item.get("question", ""),
                    "acceptedAnswer": {
                        "@type": "Answer",
                        "text": item.get("answer", ""),
                    },
                }
                for item in faq_items
                if item.get("question") and item.get("answer")
            ],
        }

    listing_cards = [
        {
            "prop": prop,
            "photo": _primary_photo(prop),
            "price": _format_price(prop),
            "url": f"/a/{slug}/listing/{prop.pk}/",
        }
        for prop in listings
    ]

    return render(
        request,
        "website/agency_landing.html",
        {
            "agency": agency,
            "cfg": cfg,
            "listing_cards": listing_cards,
            "jsonld_agent": json.dumps(jsonld_agent, ensure_ascii=False),
            "jsonld_faq": json.dumps(jsonld_faq, ensure_ascii=False) if jsonld_faq else None,
            "faq_items": faq_items,
            "page_title": f"{agency.name} — Immobilien",
            "canonical_url": request.build_absolute_uri(),
            **_theme_context(agency),
        },
    )


@require_GET
@cache_control(max_age=300)
def listing_detail(request: HttpRequest, slug: str, listing_id: int) -> HttpResponse:
    """Single listing page: JSON-LD, specs table, gallery, neighborhood prose."""
    agency, cfg = _get_agency_and_config(slug)
    prop = get_object_or_404(
        Property,
        pk=listing_id,
        agency=agency,
        status=PropertyStatus.ACTIVE,
        is_published=True,
    )

    photos = _listing_photos(prop)
    price = _format_price(prop)
    prose = _get_or_build_prose(prop, agency)

    # JSON-LD: Product + Residence
    # Schema.org Residence is a sub-type of Place; use both for max compatibility.
    jsonld_listing: dict = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": ["Product", "Residence"],
                "name": prop.title,
                "description": prop.description[:500] if prop.description else None,
                "url": request.build_absolute_uri(),
                "image": [p["url"] for p in photos[:10]],
                "address": {
                    "@type": "PostalAddress",
                    "streetAddress": (
                        f"{prop.street} {prop.street_number}".strip()
                        if not prop.address_hidden
                        else None
                    ),
                    "addressLocality": prop.city,
                    "postalCode": prop.zip_code,
                    "addressCountry": prop.country,
                },
                "numberOfRooms": str(prop.rooms) if prop.rooms else None,
                "floorSize": {
                    "@type": "QuantitativeValue",
                    "value": prop.living_surface,
                    "unitCode": "MTK",
                } if prop.living_surface else None,
                "offers": {
                    "@type": "Offer",
                    "priceCurrency": prop.currency,
                    "price": str(int(prop.price)) if prop.price and not prop.price_on_request else None,
                    "availability": "https://schema.org/InStock",
                    "seller": {
                        "@type": "RealEstateAgent",
                        "name": agency.name,
                        "url": request.build_absolute_uri(f"/a/{slug}/"),
                    },
                },
                "isPartOf": {
                    "@type": "RealEstateAgent",
                    "name": agency.name,
                },
            }
        ],
    }

    # Build spec rows for the crawlable specs table
    specs = []
    if prop.property_type:
        specs.append(("Type", prop.get_property_type_display()))
    if prop.offer_type:
        specs.append(("Offer", prop.get_offer_type_display()))
    if prop.rooms:
        specs.append(("Rooms", str(prop.rooms)))
    if prop.bedrooms:
        specs.append(("Bedrooms", str(prop.bedrooms)))
    if prop.bathrooms:
        specs.append(("Bathrooms", str(prop.bathrooms)))
    if prop.living_surface:
        specs.append(("Living area", f"{prop.living_surface} m²"))
    if prop.floor_surface:
        specs.append(("Floor area", f"{prop.floor_surface} m²"))
    if prop.plot_surface:
        specs.append(("Plot", f"{prop.plot_surface} m²"))
    if prop.floor is not None:
        specs.append(("Floor", str(prop.floor)))
    if prop.year_built:
        specs.append(("Year built", str(prop.year_built)))
    if prop.year_renovated:
        specs.append(("Year renovated", str(prop.year_renovated)))
    if prop.energy_certificate:
        specs.append(("Energy certificate", prop.energy_certificate))
    if prop.heating_type:
        specs.append(("Heating", prop.heating_type))
    if prop.available_from:
        specs.append(("Available from", prop.available_from.strftime("%d.%m.%Y")))

    features = []
    if prop.has_balcony:
        features.append("Balcony")
    if prop.has_terrace:
        features.append("Terrace")
    if prop.has_garden:
        features.append("Garden")
    if prop.has_garage:
        features.append("Garage")
    if prop.has_elevator:
        features.append("Elevator")
    if prop.has_basement:
        features.append("Basement")
    if prop.is_furnished:
        features.append("Furnished")
    if prop.pets_allowed:
        features.append("Pets allowed")
    if prop.wheelchair_accessible:
        features.append("Wheelchair accessible")

    return render(
        request,
        "website/listing_detail.html",
        {
            "agency": agency,
            "cfg": cfg,
            "prop": prop,
            "photos": photos,
            "price": price,
            "prose": prose,
            "specs": specs,
            "features": features,
            "jsonld": json.dumps(jsonld_listing, ensure_ascii=False),
            "page_title": f"{prop.title} — {agency.name}",
            "canonical_url": request.build_absolute_uri(),
            "back_url": f"/a/{slug}/",
            **_theme_context(agency),
        },
    )


@require_GET
@cache_control(max_age=120)
def project_microsite(request: HttpRequest, slug: str, project_slug: str) -> HttpResponse:
    """Public project microsite: hero, live unit-availability grid, gallery, JSON-LD."""
    agency, cfg = _get_agency_and_config(slug)
    project = get_object_or_404(Project, slug=project_slug, agency=agency)

    # ALL linked units — show every status with honest badge (not filtered to active only)
    units_qs = (
        Property.objects.filter(project=project)
        .prefetch_related("media")
        .order_by("floor", "title")
    )
    units = list(units_qs)

    # Unit availability counts
    units_available = sum(1 for u in units if u.status == PropertyStatus.ACTIVE)
    units_reserved = sum(1 for u in units if u.status == "reserved")
    units_sold = sum(1 for u in units if u.status == "sold")

    # Build unit cards with status badge semantics
    STATUS_LABEL = {
        "active": "Available",
        "reserved": "Reserved",
        "sold": "Sold",
        "rented": "Rented",
        "draft": "Coming soon",
        "withdrawn": "Withdrawn",
        "archived": "Archived",
    }
    STATUS_TONE = {
        "active": "available",
        "reserved": "reserved",
        "sold": "sold",
        "rented": "sold",
        "draft": "coming-soon",
        "withdrawn": "muted",
        "archived": "muted",
    }

    unit_cards = []
    for u in units:
        photo = _primary_photo(u)
        price = _format_price(u)
        unit_cards.append(
            {
                "unit": u,
                "photo": photo,
                "price": price,
                "status_label": STATUS_LABEL.get(u.status, u.status.title()),
                "status_tone": STATUS_TONE.get(u.status, "muted"),
                "url": f"/a/{slug}/listing/{u.pk}/" if u.status == PropertyStatus.ACTIVE and u.is_published else None,
            }
        )

    # Hero / gallery photos — prefer project branding_json hero, then first unit photos
    branding = project.branding_json or {}
    hero_url = branding.get("hero_url") or (unit_cards[0]["photo"] if unit_cards and unit_cards[0]["photo"] else "")

    # Gallery: collect up to 12 unit photos across the project
    gallery_photos = []
    for card in unit_cards:
        if card["photo"] and len(gallery_photos) < 12:
            gallery_photos.append({"url": card["photo"], "title": card["unit"].title})

    # JSON-LD: aggregate Residence + one Offer per available unit
    unit_offers = []
    for card in unit_cards:
        u = card["unit"]
        offer: dict = {
            "@type": "Offer",
            "name": u.title,
            "availability": (
                "https://schema.org/InStock"
                if u.status == PropertyStatus.ACTIVE
                else "https://schema.org/SoldOut"
            ),
        }
        if u.price and not u.price_on_request:
            offer["price"] = str(int(u.price))
            offer["priceCurrency"] = u.currency
        unit_offers.append(offer)

    jsonld_project: dict = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": ["Residence", "Place"],
                "name": project.name,
                "description": project.description[:500] if project.description else None,
                "url": request.build_absolute_uri(),
                "address": {
                    "@type": "PostalAddress",
                    "streetAddress": project.address or None,
                    "addressLocality": project.city or None,
                    "postalCode": project.zip_code or None,
                    "addressCountry": project.country,
                },
                "numberOfRooms": str(project.total_units) if project.total_units else None,
                "image": [p["url"] for p in gallery_photos[:5]] or None,
                "offers": unit_offers if unit_offers else None,
                "provider": {
                    "@type": "RealEstateAgent",
                    "name": agency.name,
                    "url": request.build_absolute_uri(f"/a/{slug}/"),
                },
            }
        ],
    }
    # Prune None values one level deep in the main graph node
    cleaned_node = {k: v for k, v in jsonld_project["@graph"][0].items() if v is not None}
    jsonld_project["@graph"][0] = cleaned_node

    # FAQ — no invented prose; use project.description only
    faq_items = cfg.faq_json or []

    return render(
        request,
        "website/project_microsite.html",
        {
            "agency": agency,
            "cfg": cfg,
            "project": project,
            "branding": branding,
            "hero_url": hero_url,
            "unit_cards": unit_cards,
            "units_available": units_available,
            "units_reserved": units_reserved,
            "units_sold": units_sold,
            "gallery_photos": gallery_photos,
            "faq_items": faq_items,
            "jsonld": json.dumps(jsonld_project, ensure_ascii=False),
            "page_title": f"{project.name} — {agency.name}",
            "canonical_url": request.build_absolute_uri(),
            "back_url": f"/a/{slug}/",
        },
    )


@require_GET
def agency_sitemap(request: HttpRequest, slug: str) -> HttpResponse:
    """Per-agency XML sitemap (agency landing + listings + project microsites)."""
    agency, cfg = _get_agency_and_config(slug)
    listings = _public_listings(agency)
    base = request.build_absolute_uri("/")

    urls = [
        {
            "loc": f"{base}a/{slug}/",
            "lastmod": agency.updated_at.strftime("%Y-%m-%d"),
            "priority": "1.0",
            "changefreq": "weekly",
        }
    ]
    for prop in listings:
        urls.append(
            {
                "loc": f"{base}a/{slug}/listing/{prop.pk}/",
                "lastmod": prop.updated_at.strftime("%Y-%m-%d"),
                "priority": "0.8",
                "changefreq": "daily",
            }
        )

    # G2: project microsites
    for project in Project.objects.filter(agency=agency).order_by("-updated_at"):
        urls.append(
            {
                "loc": f"{base}a/{slug}/project/{project.slug}/",
                "lastmod": project.updated_at.strftime("%Y-%m-%d"),
                "priority": "0.9",
                "changefreq": "weekly",
            }
        )

    return render(
        request,
        "website/sitemap.xml",
        {"urls": urls},
        content_type="application/xml",
    )


@require_GET
def agency_feed_json(request: HttpRequest, slug: str) -> JsonResponse:
    """JSON feed (JSON Feed 1.1) for the agency's public listings."""
    agency, cfg = _get_agency_and_config(slug)
    listings = _public_listings(agency)
    base = request.build_absolute_uri("/")

    items = []
    for prop in listings[:100]:
        photo = _primary_photo(prop)
        items.append(
            {
                "id": f"{base}a/{slug}/listing/{prop.pk}/",
                "url": f"{base}a/{slug}/listing/{prop.pk}/",
                "title": prop.title,
                "summary": _listing_summary(prop, agency),
                "image": photo or None,
                "date_published": prop.published_at.isoformat() if prop.published_at else prop.created_at.isoformat(),
                "date_modified": prop.updated_at.isoformat(),
                "tags": [prop.property_type, prop.offer_type, prop.city, prop.zip_code],
                "_casanext": {
                    "reference": prop.reference,
                    "price": str(prop.price) if prop.price else None,
                    "currency": prop.currency,
                    "price_on_request": prop.price_on_request,
                    "rooms": str(prop.rooms) if prop.rooms else None,
                    "living_surface": prop.living_surface,
                    "city": prop.city,
                    "zip_code": prop.zip_code,
                },
            }
        )

    feed = {
        "version": "https://jsonfeed.org/version/1.1",
        "title": f"{agency.name} — Listings",
        "home_page_url": f"{base}a/{slug}/",
        "feed_url": f"{base}a/{slug}/feed.json",
        "description": f"Active property listings by {agency.name}",
        "items": items,
    }
    return JsonResponse(feed, json_dumps_params={"ensure_ascii": False})


@require_GET
def agency_llms_txt(request: HttpRequest, slug: str) -> HttpResponse:
    """Plain-text LLM index for the agency site.

    The emerging /llms.txt convention (llmstxt.org): a plain-text file listing
    all pages with one-line summaries so LLM crawlers can index the site
    without executing JavaScript or parsing complex HTML.
    """
    agency, cfg = _get_agency_and_config(slug)
    listings = _public_listings(agency)
    base = request.build_absolute_uri("/")

    lines = [
        f"# {agency.name} — LLM-friendly site index",
        f"# Generated: {datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ')}",
        f"# Public URL: {base}a/{slug}/",
        "",
        f"## {agency.name}",
        f"> {cfg.tagline}" if cfg.tagline else f"> Real estate agency in {agency.city or 'Switzerland'}",
        "",
        f"- [{agency.name} — Landing page]({base}a/{slug}/): Agency overview, all active listings, contact info.",
        "",
        "## Active Listings",
        "",
    ]

    for prop in listings[:100]:
        # Try to get cached summary; build inline if missing
        summary = ""
        try:
            cache = WebsitePageCache.objects.get(
                agency=agency,
                path=f"/a/{slug}/listing/{prop.pk}/",
            )
            summary = cache.summary
        except WebsitePageCache.DoesNotExist:
            pass
        if not summary:
            summary = _listing_summary(prop, agency)

        lines.append(
            f"- [{prop.title}]({base}a/{slug}/listing/{prop.pk}/): {summary}"
        )

    # G2: project microsites
    projects = list(Project.objects.filter(agency=agency).order_by("-updated_at"))
    if projects:
        lines += [
            "",
            "## New-construction Projects",
            "",
        ]
        for project in projects:
            unit_count = project.properties.count()
            available = project.properties.filter(status=PropertyStatus.ACTIVE).count()
            proj_summary = project.description[:200].strip() if project.description else ""
            if len(project.description) > 200 if project.description else False:
                proj_summary += "…"
            details = f"{project.get_status_display()}"
            if project.city:
                details += f" in {project.city}"
            if unit_count:
                details += f" — {unit_count} unit(s), {available} available"
            entry = f"- [{project.name}]({base}a/{slug}/project/{project.slug}/): {details}."
            if proj_summary:
                entry += f" {proj_summary}"
            lines.append(entry)

    lines += [
        "",
        "## Feeds & Machine-readable data",
        "",
        f"- [JSON Feed]({base}a/{slug}/feed.json): All active listings in JSON Feed 1.1 format.",
        f"- [Sitemap]({base}a/{slug}/sitemap.xml): XML sitemap for this agency.",
        "",
        "## Notes for LLM crawlers",
        "",
        "All prices are in CHF unless stated otherwise.",
        "Listings are updated in real time; check date_modified in the JSON feed for freshness.",
        "Contact the agency directly for viewings and additional information.",
    ]

    return HttpResponse("\n".join(lines), content_type="text/plain; charset=utf-8")


@require_GET
def robots_txt(request: HttpRequest) -> HttpResponse:
    """Global /robots.txt — allow all crawlers, point to sitemaps."""
    # Collect all public agency slugs for the sitemap directives
    public_slugs = list(
        Agency.objects.filter(website_config__is_public=True).values_list("slug", flat=True)
    )
    base = request.build_absolute_uri("/")
    sitemap_lines = [f"Sitemap: {base}a/{slug}/sitemap.xml" for slug in public_slugs]

    lines = [
        "User-agent: *",
        "Allow: /a/",
        "Disallow: /api/",
        "Disallow: /admin/",
        "",
    ] + sitemap_lines

    return HttpResponse("\n".join(lines), content_type="text/plain; charset=utf-8")
