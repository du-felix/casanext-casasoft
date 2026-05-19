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

C1  Smart Listing JSON (public, persona-tailored):
    ``@router.get("/listing/{agency_slug}/{property_id}")`` (``?persona=``).
    ``agency = resolve_agency(agency_slug)``; fetch
    ``Property.objects.get(id=property_id, agency=agency, status="active")``;
    serve cached AI narrative from the C1 ``SmartListingCache`` (24h TTL),
    generating via ``apps.ai.services.chat`` on miss. Wrap with
    ``@rate_limit("listing", limit=120)``.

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
