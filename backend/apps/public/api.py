"""Public, UNAUTHENTICATED API surface (C0 foundation).

This is the first and only Ninja router in the codebase that is registered
WITHOUT ``auth=django_auth`` (see ``casanext/api.py`` — registration line is
in the C0 ``## WIRING`` note). Architecture decision #3 in
``docs/audit/nestermind-gap-plan.md`` mandates that everything mounted here is:

1. **Strictly read-only.** No POST/PUT/PATCH/DELETE that mutates CRM state.
   The only writes later phases perform are narrow analytics counter bumps
   (A5 open/click) done inside otherwise-GET tracking endpoints, never general
   record mutation. Add only ``@router.get`` handlers here.
2. **Agency-scoped via ``Agency.slug``.** ``Agency.slug`` is ``unique``
   (``apps/agencies/models.py``). Every data endpoint takes ``agency_slug`` in
   the path and resolves the tenant from it with :func:`resolve_agency` — never
   from ``request.user`` (there is no authenticated user on this surface).
3. **Rate-limited per IP.** Use the :func:`rate_limit` decorator (cache-based,
   no new infra — uses Django's default cache). It is deliberately generic so
   A4/A5/C1/C2/E1 all reuse the same throttle with their own bucket + limits.

--------------------------------------------------------------------------
EXTENSION SEAMS — later agents add their endpoints here, nowhere else
--------------------------------------------------------------------------

A4  Owner reports (magic link, no login):
    ``@router.get("/owner-report/{token}")``
    Resolve ``apps.mandates.OwnerReportToken`` by opaque ``token`` (check
    ``expires_at``), return the report payload / a redirect to the stored
    ``Document`` file. Wrap with ``@rate_limit("owner_report", limit=30)``.
    The token itself is the auth — do NOT also require agency_slug.

A5  Campaign open/click tracking:
    ``@router.get("/t/open/{mid}.gif")``  → 1x1 transparent GIF
        (``HttpResponse(GIF_1PX, content_type="image/gif")``); side-effect:
        set ``Message.opened_at`` if unset, roll up ``Campaign.opened_count``.
    ``@router.get("/t/click/{mid}")`` (``?u=`` target) → 302 redirect to the
        validated ``u`` URL; side-effect: set ``Message.clicked_at``.
    These are the *only* sanctioned write side-effects on this router and must
    stay idempotent + best-effort (never 500 a pixel). Use
    ``@rate_limit("track", limit=600)`` — generous, it's per recipient open.

C1  Smart Listing JSON (public, persona-tailored) — LANDED below:
    ``@router.get("/listing/{agency_slug}/{property_id}")`` (``?persona=``).
    ``agency = resolve_agency(agency_slug)``; fetch active
    ``Property`` scoped to that agency; serve the cached AI narrative from
    the C1 ``SmartListingCache`` (24h TTL), generating via
    ``apps.ai.services.chat`` on miss with an honest non-AI fallback.
    Wrapped with ``@rate_limit("listing", limit=120)``. The only write is
    the ``view_count`` analytics bump (same sanctioned pattern as A5).

C2 / E1  Public feeds (portal pull-feed + social):
    ``@router.get("/feed/{agency_slug}/properties.swissrets.json")`` and the
    legacy ``.../properties.swissrets.xml`` — serialize the agency's active
    ``Property`` rows via ``apps.integrations.swissrets`` (E1). Heavy + cacheable
    → wrap with ``@rate_limit("feed", limit=60)`` and add a short cache layer.

Pattern for any new endpoint::

    @router.get("/listing/{agency_slug}/{property_id}")
    @rate_limit("listing", limit=120)
    def public_listing(request, agency_slug: str, property_id: int):
        agency = resolve_agency(agency_slug)
        ...

Keep this docstring authoritative: if you add a seam, document it here.
"""

from __future__ import annotations

import base64
from functools import wraps

from django.core.cache import cache
from django.http import HttpRequest, HttpResponse, HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError

from apps.agencies.models import Agency

# No ``auth=`` here and the parent registration in ``casanext/api.py`` must NOT
# pass ``auth=django_auth`` — this router is public by design.
router = Router(tags=["public"])


# ---------------------------------------------------------------------------
# Per-IP rate limiting (cache-based, reusable by A4/A5/C1/C2/E1)
# ---------------------------------------------------------------------------

# Default fixed-window throttle. ``window`` is seconds; ``limit`` is the max
# number of requests from one IP, per bucket, per window. No new infra: this
# uses Django's configured cache (LocMemCache by default in this project) which
# is sufficient for the demo. The TODO seam for production is a shared cache
# backend (Redis) — the API of this helper does not change.
RATE_LIMIT_DEFAULT_LIMIT = 120
RATE_LIMIT_DEFAULT_WINDOW = 60


def client_ip(request: HttpRequest) -> str:
    """Best-effort client IP, honouring a single proxy hop.

    Public endpoints are typically behind a reverse proxy, so prefer the first
    address in ``X-Forwarded-For`` and fall back to ``REMOTE_ADDR``.
    """
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "0.0.0.0")


def check_rate_limit(
    request: HttpRequest,
    bucket: str,
    *,
    limit: int = RATE_LIMIT_DEFAULT_LIMIT,
    window: int = RATE_LIMIT_DEFAULT_WINDOW,
) -> None:
    """Raise ``HttpError(429)`` if this IP exceeded ``limit`` in ``window``.

    Imperative form for call sites that can't use the decorator (e.g. inside a
    handler that needs the IP before deciding the bucket). Fixed-window
    counter keyed by ``(bucket, ip)``.
    """
    ip = client_ip(request)
    key = f"public:rl:{bucket}:{ip}"
    try:
        # add() only sets if missing → starts a fresh window at first hit.
        added = cache.add(key, 1, timeout=window)
        count = 1 if added else cache.incr(key)
    except ValueError:
        # Key expired between add() and incr() — treat as a fresh window.
        cache.set(key, 1, timeout=window)
        count = 1
    if count > limit:
        raise HttpError(429, "Rate limit exceeded. Try again shortly.")


def rate_limit(
    bucket: str,
    *,
    limit: int = RATE_LIMIT_DEFAULT_LIMIT,
    window: int = RATE_LIMIT_DEFAULT_WINDOW,
):
    """Decorator form of :func:`check_rate_limit` for Ninja handlers.

    The wrapped handler's first positional arg must be the ``request`` (Ninja's
    convention). Usage::

        @router.get("/listing/{agency_slug}/{property_id}")
        @rate_limit("listing", limit=120)
        def public_listing(request, agency_slug: str, property_id: int):
            ...
    """

    def decorator(func):
        @wraps(func)
        def wrapper(request: HttpRequest, *args, **kwargs):
            check_rate_limit(request, bucket, limit=limit, window=window)
            return func(request, *args, **kwargs)

        return wrapper

    return decorator


# ---------------------------------------------------------------------------
# Agency scoping
# ---------------------------------------------------------------------------


def resolve_agency(agency_slug: str) -> Agency:
    """Resolve the tenant for a public request from its unique slug.

    Every data-bearing public endpoint MUST scope through this — there is no
    authenticated user on this router, so the slug is the only tenant signal.
    Returns 404 (not 403) for unknown slugs so the public surface does not leak
    which agencies exist.
    """
    return get_object_or_404(Agency, slug=agency_slug)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


class PingResponse(Schema):
    status: str
    surface: str
    read_only: bool


@router.get("/ping", response=PingResponse)
@rate_limit("ping", limit=60, window=60)
def ping(request: HttpRequest):
    """Liveness probe for the public surface.

    Real, working endpoint (no DB, no auth) used to verify the router is
    mounted without ``django_auth`` and that the rate limiter is in the path.
    """
    return {"status": "ok", "surface": "public", "read_only": True}


class AgencyPublicCard(Schema):
    slug: str
    name: str
    city: str
    country: str
    website: str
    logo_url: str


@router.get("/agency/{agency_slug}", response=AgencyPublicCard)
@rate_limit("agency", limit=120, window=60)
def agency_card(request: HttpRequest, agency_slug: str):
    """Minimal public agency identity card — exercises the agency-scoping seam.

    Returns only already-public, non-sensitive branding/contact fields. This
    doubles as the reference implementation for the ``resolve_agency`` +
    ``rate_limit`` pattern that A4/C1/C2/E1 must follow.
    """
    agency = resolve_agency(agency_slug)
    return {
        "slug": agency.slug,
        "name": agency.name,
        "city": agency.city,
        "country": agency.country,
        "website": agency.website,
        "logo_url": agency.logo_url,
    }


# ---------------------------------------------------------------------------
# A4 — Owner report (magic link, no login). The opaque token IS the credential;
# no agency_slug. 404 on unknown/expired so the surface leaks nothing.
# ---------------------------------------------------------------------------


class OwnerReportOut(Schema):
    mandate_reference: str
    property_title: str
    property_reference: str
    agency_name: str
    owner_name: str
    period_start: str
    period_end: str
    inquiries: int
    viewings: int
    days_on_market: int | None
    portal_rows: list
    report_html: str
    document_url: str | None


@router.get("/owner-report/{token}", response=OwnerReportOut)
@rate_limit("owner_report", limit=30)
def owner_report(request: HttpRequest, token: str):
    # Local imports: avoid an app-load import cycle (casanext/api imports both
    # this router and the mandates router).
    from apps.mandates.api import _latest_report
    from apps.mandates.models import OwnerReportToken
    from apps.mandates.reports import build_report_data, render_report_html

    tok = (
        OwnerReportToken.objects.select_related(
            "mandate__property", "mandate__owner_contact", "mandate__agency"
        )
        .filter(token=token)
        .first()
    )
    if tok is None or not tok.is_valid:
        raise HttpError(404, "This owner link is invalid or has expired.")

    tok.access_count = (tok.access_count or 0) + 1
    tok.last_accessed_at = timezone.now()
    tok.save(update_fields=["access_count", "last_accessed_at"])

    m = tok.mandate
    data = build_report_data(m)
    doc = _latest_report(m)
    return {
        "mandate_reference": m.reference,
        "property_title": m.property.title,
        "property_reference": m.property.reference,
        "agency_name": m.agency.name,
        "owner_name": m.owner_contact.display_name,
        "period_start": data.period_start.isoformat(),
        "period_end": data.period_end.isoformat(),
        "inquiries": data.inquiries,
        "viewings": data.viewings,
        "days_on_market": data.days_on_market,
        "portal_rows": data.portal_rows,
        "report_html": render_report_html(data),
        "document_url": (doc.file.url if doc and doc.file else None),
    }


# ---------------------------------------------------------------------------
# A5 — Campaign open/click tracking. The ONLY sanctioned write side-effects on
# this router: narrow analytics counter bumps inside otherwise-GET endpoints.
# Idempotent + best-effort — a tracking pixel must never 500 or leak which ids
# are valid.
# ---------------------------------------------------------------------------

# base64 of the 43-byte transparent GIF89a 1×1 pixel.
_PIXEL_GIF = base64.b64decode(
    "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
)


@router.get("/t/open/{mid}.gif")
@rate_limit("track", limit=600)
def track_open(request: HttpRequest, mid: str):
    from django.db.models import F

    from apps.communications.models import Campaign, Message

    msg = (
        Message.objects.filter(tracking_id=mid)
        .only("id", "opened_at", "campaign_id")
        .first()
    )
    if msg is not None and msg.opened_at is None:
        msg.opened_at = timezone.now()
        msg.save(update_fields=["opened_at"])
        if msg.campaign_id:
            Campaign.objects.filter(id=msg.campaign_id).update(
                opened_count=F("opened_count") + 1
            )
    resp = HttpResponse(_PIXEL_GIF, content_type="image/gif")
    resp["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    return resp


@router.get("/t/click/{mid}")
@rate_limit("track", limit=600)
def track_click(request: HttpRequest, mid: str, u: str = ""):
    from django.db.models import F

    from apps.communications.models import Campaign, Message

    msg = (
        Message.objects.filter(tracking_id=mid)
        .only("id", "clicked_at", "opened_at", "campaign_id")
        .first()
    )
    if msg is not None:
        fields = []
        if msg.clicked_at is None:
            msg.clicked_at = timezone.now()
            fields.append("clicked_at")
            if msg.campaign_id:
                Campaign.objects.filter(id=msg.campaign_id).update(
                    clicked_count=F("clicked_count") + 1
                )
        if msg.opened_at is None:  # a click implies an open
            msg.opened_at = timezone.now()
            fields.append("opened_at")
            if msg.campaign_id:
                Campaign.objects.filter(id=msg.campaign_id).update(
                    opened_count=F("opened_count") + 1
                )
        if fields:
            msg.save(update_fields=fields)
    target = u or "/"
    if not (
        target.startswith("http://")
        or target.startswith("https://")
        or target.startswith("/")
    ):
        target = "/"  # never open-redirect to a scheme-relative / javascript: URL
    return HttpResponseRedirect(target)


# ---------------------------------------------------------------------------
# C1 — Smart Listing JSON (public, persona-tailored). Read-only + agency-scoped
# by slug + rate-limited, exactly like the OwnerReport endpoint above. The only
# write is the narrow ``SmartListingCache.view_count`` analytics bump (the same
# sanctioned-counter pattern as A5), never general record mutation.
# ---------------------------------------------------------------------------

_PERSONAS = ("family", "investor", "couple", "pro")


def _build_listing_facts(agency: Agency, prop) -> str:
    """Server-built [LISTING FACTS] block — the ONLY source of truth the LLM
    sees. Ported from the C1 reference's context builder; emits only fields
    that are set so the model never has a null to hallucinate around.
    """
    lines: list[str] = [f"Agency: {agency.name}"]
    if agency.city:
        lines.append(f"Agency location: {agency.city}")

    lines.append(f"Listing title: {prop.title}")
    lines.append(f"Reference: {prop.reference}")
    lines.append(
        f"Type: {prop.get_property_type_display()} — "
        f"{prop.get_offer_type_display()} ({prop.get_status_display()})"
    )

    if not prop.address_hidden:
        where = ", ".join(
            x for x in [prop.city, prop.zip_code, prop.region] if x
        )
    else:
        where = ", ".join(x for x in [prop.city, prop.region] if x)
    if where:
        lines.append(f"Location: {where}")

    if prop.price_on_request:
        lines.append("Price: on request (not disclosed online)")
    elif prop.price is not None:
        lines.append(f"Price: {prop.currency} {prop.price:,.0f}")
    else:
        lines.append("Price: not published")
    if prop.extra_costs is not None:
        lines.append(
            f"Extra costs / Nebenkosten: {prop.currency} {prop.extra_costs:,.0f}"
        )

    if prop.rooms is not None:
        lines.append(f"Rooms: {prop.rooms}")
    if prop.bedrooms is not None:
        lines.append(f"Bedrooms: {prop.bedrooms}")
    if prop.bathrooms is not None:
        lines.append(f"Bathrooms: {prop.bathrooms}")
    if prop.living_surface:
        lines.append(f"Living surface: {prop.living_surface} m²")
    if prop.plot_surface:
        lines.append(f"Plot surface: {prop.plot_surface} m²")
    if prop.floor is not None:
        lines.append(f"Floor: {prop.floor}")
    if prop.year_built:
        lines.append(f"Year built: {prop.year_built}")
    if prop.year_renovated:
        lines.append(f"Year renovated: {prop.year_renovated}")
    if prop.energy_certificate:
        lines.append(f"Energy class: {prop.energy_certificate}")
    if prop.heating_type:
        lines.append(f"Heating: {prop.heating_type}")
    if prop.available_from:
        lines.append(f"Available from: {prop.available_from.isoformat()}")

    feats = [
        name
        for flag, name in [
            (prop.has_balcony, "balcony"),
            (prop.has_terrace, "terrace"),
            (prop.has_garden, "garden"),
            (prop.has_garage, "garage"),
            (prop.has_elevator, "elevator"),
            (prop.has_basement, "basement"),
            (prop.is_furnished, "furnished"),
            (prop.pets_allowed, "pets allowed"),
            (prop.wheelchair_accessible, "wheelchair accessible"),
        ]
        if flag
    ]
    if prop.parking_spaces:
        feats.append(f"{prop.parking_spaces} parking space(s)")
    if feats:
        lines.append("Features: " + ", ".join(feats))

    if prop.description:
        lines.append(f"Agent description: {prop.description.strip()}")

    return "\n".join(lines)


def _fallback_narrative(prop) -> dict:
    """Honest non-AI narrative — listing facts only, no fabricated angle.

    Used when no AI provider is configured or the call fails. Never invents a
    persona story; just restates the real facts so the public page is still
    useful and truthful.
    """
    bits: list[str] = []
    if prop.rooms is not None:
        bits.append(f"{prop.rooms} rooms")
    if prop.living_surface:
        bits.append(f"{prop.living_surface} m²")
    if prop.city:
        bits.append(prop.city)
    summary = (
        f"{prop.title} — " + ", ".join(bits) + "."
        if bits
        else f"{prop.title}."
    )
    return {
        "hero": prop.title,
        "summary": summary,
        "sections": [],
        "cta": "Contact the agency to arrange a viewing.",
    }


def _generate_narrative(agency: Agency, prop, persona: str) -> tuple[dict, bool]:
    """Generate a persona-tailored narrative via ``apps.ai.services.chat``.

    Returns ``(narrative_dict, ai_used)``. Falls back honestly to the
    listing-facts narrative when no provider is configured or the call /
    JSON parse fails — the public surface must never 500 or fabricate.
    """
    import json

    from apps.ai.prompts import SMART_LISTING
    from apps.ai.services import chat, resolve_client

    resolved = resolve_client(agency.id)
    if resolved is None:
        return _fallback_narrative(prop), False

    facts = _build_listing_facts(agency, prop)
    try:
        content, _meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": SMART_LISTING},
                {
                    "role": "user",
                    "content": (
                        f"PERSONA: {persona}\nLanguage: en\n\n"
                        f"[LISTING FACTS]\n{facts}\n\n"
                        "Write the persona-tailored narrative JSON now."
                    ),
                },
            ],
            max_tokens=900,
            temperature=0.5,
            response_format={"type": "json_object"},
        )
        raw = content.strip()
        if raw.startswith("```"):
            # tolerate a stray markdown fence
            raw = raw.strip("`")
            raw = raw[raw.find("{") : raw.rfind("}") + 1]
        data = json.loads(raw)
        narrative = {
            "hero": str(data.get("hero") or prop.title),
            "summary": str(data.get("summary") or ""),
            "sections": [
                {
                    "title": str(s.get("title") or ""),
                    "body": str(s.get("body") or ""),
                }
                for s in (data.get("sections") or [])
                if isinstance(s, dict)
            ][:3],
            "cta": str(
                data.get("cta") or "Contact the agency to arrange a viewing."
            ),
        }
        return narrative, True
    except Exception:  # noqa: BLE001 — fall back honestly rather than 502
        return _fallback_narrative(prop), False


class SmartListingNarrative(Schema):
    hero: str
    summary: str
    sections: list
    cta: str


class SmartListingPublicOut(Schema):
    agency_name: str
    reference: str
    title: str
    description: str
    city: str
    price: float | None
    currency: str
    price_on_request: bool
    rooms: float | None
    living_surface: int | None
    hero_image: str | None
    persona: str
    ai_configured: bool
    cached: bool
    view_count: int
    narrative: SmartListingNarrative


@router.get("/listing/{agency_slug}/{property_id}", response=SmartListingPublicOut)
@rate_limit("listing", limit=120)
def public_listing(
    request: HttpRequest, agency_slug: str, property_id: int, persona: str = "family"
):
    """Public, persona-tailored Smart Listing JSON.

    Agency-scoped by ``slug`` (``resolve_agency``); the property must belong
    to that agency AND be ``status="active"`` — anything else 404s so the
    surface never leaks draft/sold/other-agency listings. The narrative is
    served from :class:`SmartListingCache` on a fresh hit (24h TTL) and
    generated + cached otherwise. ``view_count`` is bumped on every request
    (the only write — same sanctioned-counter pattern as A5 tracking).
    """
    from apps.properties.models import Property

    from .models import SmartListingCache

    persona = persona if persona in _PERSONAS else "family"
    agency = resolve_agency(agency_slug)

    prop = (
        Property.objects.filter(
            id=property_id, agency=agency, status="active"
        )
        .prefetch_related("media")
        .first()
    )
    if prop is None:
        raise HttpError(404, "This listing is unavailable.")

    photos = [m for m in prop.media.all() if m.kind == "photo"]
    primary = next((m for m in photos if m.is_primary), None)
    hero_image = (primary or (photos[0] if photos else None))
    hero_url = hero_image.url if hero_image else None

    row, _created = SmartListingCache.objects.get_or_create(
        property=prop, persona=persona
    )

    if row.is_fresh():
        narrative = row.content_json
        cached = True
        # Cache freshness is independent of provider state; report the live
        # provider availability so the management view stays honest.
        from apps.ai.services import resolve_client

        ai_configured = resolve_client(agency.id) is not None
    else:
        narrative, ai_used = _generate_narrative(agency, prop, persona)
        row.content_json = narrative
        cached = False
        ai_configured = ai_used

    # Sanctioned analytics bump (idempotent-safe, best-effort).
    from django.db.models import F

    SmartListingCache.objects.filter(pk=row.pk).update(
        view_count=F("view_count") + 1
    )
    if not cached:
        # save() runs auto_now → refreshes generated_at to start the TTL.
        row.save(update_fields=["content_json", "generated_at"])
    row.refresh_from_db(fields=["view_count"])

    return {
        "agency_name": agency.name,
        "reference": prop.reference,
        "title": prop.title,
        "description": prop.description or "",
        "city": prop.city,
        "price": float(prop.price) if prop.price is not None else None,
        "currency": prop.currency,
        "price_on_request": prop.price_on_request,
        "rooms": float(prop.rooms) if prop.rooms is not None else None,
        "living_surface": prop.living_surface,
        "hero_image": hero_url,
        "persona": persona,
        "ai_configured": ai_configured,
        "cached": cached,
        "view_count": row.view_count,
        "narrative": narrative,
    }
