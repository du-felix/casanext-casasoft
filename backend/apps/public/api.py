"""Public, UNAUTHENTICATED API surface.

Registered in casanext/api.py WITHOUT `auth=django_auth`. Everything here is:
- read-only (no DB writes from anonymous callers in this foundation),
- agency-scoped via Agency.slug (never leaks cross-tenant data),
- rate-limited per IP (apps.public.throttle).

This is the first public endpoint pattern in the codebase. Later phases hang
their public routes off this same router/contract:
  - A4  owner reports by signed token  (apps.public.tokens)
  - A5  campaign open pixel / click redirect
  - C1  personalized smart-listing JSON
  - C2/G1  SwissRETS / JSON property feeds
  - E4  contact self-service / DSG token page
"""

from __future__ import annotations

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Router, Schema
from ninja.errors import HttpError

from apps.agencies.models import Agency
from apps.properties.models import Property, PropertyStatus

from .throttle import throttle

router = Router(tags=["public"])

# A listing is publicly visible only when its agency has marked it live.
PUBLIC_STATUSES = {PropertyStatus.ACTIVE, PropertyStatus.RESERVED}


class AgencyPublicOut(Schema):
    name: str
    slug: str
    legal_name: str
    website: str
    email: str
    phone: str
    city: str
    logo_url: str
    brand_color: str
    accent_color: str
    active_listings: int


class MediaOut(Schema):
    url: str
    kind: str
    title: str
    is_primary: bool


class ListingPublicOut(Schema):
    id: int
    reference: str
    title: str
    description: str
    property_type: str
    offer_type: str
    status: str
    # Address is suppressed when the agency hid it for this listing.
    street: str
    city: str
    zip_code: str
    region: str
    country: str
    price: float | None
    currency: str
    price_on_request: bool
    rooms: float | None
    bedrooms: int | None
    bathrooms: int | None
    living_surface: int | None
    plot_surface: int | None
    year_built: int | None
    energy_certificate: str
    media: list[MediaOut]
    agency: AgencyPublicOut


def _agency_dict(a: Agency) -> dict:
    active = a.properties.filter(status__in=PUBLIC_STATUSES, is_published=True).count()
    return {
        "name": a.name,
        "slug": a.slug,
        "legal_name": a.legal_name,
        "website": a.website,
        "email": a.email,
        "phone": a.phone,
        "city": a.city,
        "logo_url": a.logo_url,
        "brand_color": a.brand_color,
        "accent_color": a.accent_color,
        "active_listings": active,
    }


@router.get("/health")
def health(request: HttpRequest):
    throttle(request, "health", limit=120, window=60)
    return {"ok": True, "service": "casanext-public"}


@router.get("/agency/{slug}", response=AgencyPublicOut)
def public_agency(request: HttpRequest, slug: str):
    throttle(request, "agency", limit=60, window=60)
    agency = get_object_or_404(Agency, slug=slug)
    return _agency_dict(agency)


@router.get("/agency/{slug}/listings", response=list[ListingPublicOut])
def public_listings(request: HttpRequest, slug: str, limit: int = 24, offset: int = 0):
    throttle(request, "listings", limit=60, window=60)
    agency = get_object_or_404(Agency, slug=slug)
    limit = max(1, min(limit, 100))
    qs = (
        agency.properties.filter(status__in=PUBLIC_STATUSES, is_published=True)
        .prefetch_related("media")
        .order_by("-published_at", "-updated_at")[offset : offset + limit]
    )
    return [_listing_dict(p, agency) for p in qs]


@router.get("/listing/{slug}/{property_id}", response=ListingPublicOut)
def public_listing(request: HttpRequest, slug: str, property_id: int):
    throttle(request, "listing", limit=90, window=60)
    agency = get_object_or_404(Agency, slug=slug)
    prop = get_object_or_404(
        Property.objects.prefetch_related("media"),
        id=property_id,
        agency=agency,
        status__in=PUBLIC_STATUSES,
        is_published=True,
    )
    return _listing_dict(prop, agency)


@router.get("/owner-report/{token}")
def public_owner_report(request: HttpRequest, token: str, format: str = "json"):
    """Owner views their mandate report via a signed magic link — no login.

    `?format=pdf` streams a freshly-rendered PDF; default returns JSON the
    public page renders. Read-only; the token is signed + revocable.
    """
    from django.http import HttpResponse
    from django.utils import timezone

    from apps.mandates.models import OwnerReportToken
    from apps.mandates.report import build_report_context, render_owner_report_pdf

    from .tokens import resolve

    throttle(request, "owner-report", limit=30, window=60)
    payload = resolve("owner-report", token)
    if not payload:
        raise HttpError(404, "This link is invalid or has expired.")
    tok = (
        OwnerReportToken.objects.select_related("mandate__property", "mandate__agency")
        .filter(id=payload.get("t"), mandate_id=payload.get("m"), revoked=False)
        .first()
    )
    if tok is None:
        raise HttpError(404, "This link is no longer active.")
    tok.view_count += 1
    tok.last_viewed_at = timezone.now()
    tok.save(update_fields=["view_count", "last_viewed_at"])

    mandate = tok.mandate
    if format == "pdf":
        pdf = render_owner_report_pdf(mandate)
        resp = HttpResponse(pdf, content_type="application/pdf")
        resp["Content-Disposition"] = f'inline; filename="owner-report-{mandate.property.reference}.pdf"'
        return resp

    ctx = build_report_context(mandate)
    return {
        "property": {
            "reference": ctx["property"].reference,
            "title": ctx["property"].title,
            "city": ctx["property"].city,
        },
        "agency": _agency_dict(mandate.agency),
        "period": ctx["period"],
        "kpis": ctx["kpis"],
        "portals": ctx["portals"],
        "activities": ctx["activities"],
        "pdf_url": f"/api/public/owner-report/{token}?format=pdf",
    }


def _listing_dict(p: Property, agency: Agency) -> dict:
    hidden = p.address_hidden
    return {
        "id": p.id,
        "reference": p.reference,
        "title": p.title,
        "description": p.description,
        "property_type": p.property_type,
        "offer_type": p.offer_type,
        "status": p.status,
        "street": "" if hidden else f"{p.street} {p.street_number}".strip(),
        "city": p.city,
        "zip_code": p.zip_code,
        "region": p.region,
        "country": p.country,
        "price": float(p.price) if p.price is not None else None,
        "currency": p.currency,
        "price_on_request": p.price_on_request,
        "rooms": float(p.rooms) if p.rooms is not None else None,
        "bedrooms": p.bedrooms,
        "bathrooms": p.bathrooms,
        "living_surface": p.living_surface,
        "plot_surface": p.plot_surface,
        "year_built": p.year_built,
        "energy_certificate": p.energy_certificate,
        "media": [
            {"url": m.url, "kind": m.kind, "title": m.title, "is_primary": m.is_primary}
            for m in p.media.all()
            if m.kind in ("photo", "floorplan", "tour")
        ],
        "agency": _agency_dict(agency),
    }
