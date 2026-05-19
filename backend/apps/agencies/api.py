"""Agencies & branches API."""

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Router, Schema

from .models import Agency, Branch

router = Router(tags=["agencies"])


class AgencyOut(Schema):
    id: int
    name: str
    legal_name: str
    slug: str
    email: str
    phone: str
    website: str
    street: str
    city: str
    zip_code: str
    country: str
    logo_url: str
    brand_color: str
    accent_color: str
    vat_number: str
    sia_number: str
    default_currency: str
    default_locale: str
    languages: list
    ai_provider_slug: str


class BranchOut(Schema):
    id: int
    name: str
    street: str
    city: str
    zip_code: str
    country: str
    phone: str
    email: str
    is_headquarters: bool


class AgencyUpdateIn(Schema):
    name: str | None = None
    legal_name: str | None = None
    email: str | None = None
    phone: str | None = None
    website: str | None = None
    street: str | None = None
    city: str | None = None
    zip_code: str | None = None
    country: str | None = None
    logo_url: str | None = None
    brand_color: str | None = None
    accent_color: str | None = None
    vat_number: str | None = None
    sia_number: str | None = None
    default_currency: str | None = None
    default_locale: str | None = None
    languages: list | None = None
    ai_provider_slug: str | None = None


@router.get("/me", response=AgencyOut | None)
def my_agency(request: HttpRequest):
    user = request.user
    if user.agency_id is None:
        return None
    return Agency.objects.get(pk=user.agency_id)


@router.patch("/me", response=AgencyOut)
def update_my_agency(request: HttpRequest, payload: AgencyUpdateIn):
    agency = get_object_or_404(Agency, pk=request.user.agency_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(agency, k, v)
    agency.save()
    return agency


# ---------------------------------------------------------------------------
# D1 — Public GEO website settings. The website itself is server-rendered
# Django (``apps.website``); these authenticated endpoints back the in-app
# "Public website" Settings tab. They live on the already-mounted agencies
# router (``casanext/api.py`` is in the D1 no-touch path), scoped to the
# caller's own agency exactly like ``/agencies/me``.
# ---------------------------------------------------------------------------


class WebsiteSettingsOut(Schema):
    enabled: bool
    headline: str
    bio: str
    faq_json: list
    listing_mode: str
    selected_property_ids: list
    custom_domain: str
    public_listing_count: int
    public_url_path: str  # e.g. "/a/<slug>/" — UI builds the preview link


class WebsiteSettingsIn(Schema):
    enabled: bool | None = None
    headline: str | None = None
    bio: str | None = None
    faq_json: list | None = None
    listing_mode: str | None = None
    selected_property_ids: list | None = None
    custom_domain: str | None = None


def _website_payload(agency, ws) -> dict:
    return {
        "enabled": ws.enabled,
        "headline": ws.headline,
        "bio": ws.bio,
        "faq_json": ws.faq_json or [],
        "listing_mode": ws.listing_mode,
        "selected_property_ids": ws.selected_property_ids or [],
        "custom_domain": ws.custom_domain,
        "public_listing_count": ws.public_property_queryset().count(),
        "public_url_path": f"/a/{agency.slug}/",
    }


@router.get("/website-settings", response=WebsiteSettingsOut)
def get_website_settings(request: HttpRequest):
    from apps.website.models import WebsiteSettings

    agency = get_object_or_404(Agency, pk=request.user.agency_id)
    ws = WebsiteSettings.for_agency(agency)
    return _website_payload(agency, ws)


@router.patch("/website-settings", response=WebsiteSettingsOut)
def update_website_settings(request: HttpRequest, payload: WebsiteSettingsIn):
    from apps.website.models import WebsiteSettings

    agency = get_object_or_404(Agency, pk=request.user.agency_id)
    ws = WebsiteSettings.for_agency(agency)
    data = payload.dict(exclude_unset=True)
    if "listing_mode" in data and data["listing_mode"] not in (
        WebsiteSettings.LISTING_MODE_ALL,
        WebsiteSettings.LISTING_MODE_SELECTED,
    ):
        data.pop("listing_mode")
    for k, v in data.items():
        setattr(ws, k, v)
    ws.save()
    return _website_payload(agency, ws)


@router.get("/{agency_id}", response=AgencyOut)
def get_agency(request: HttpRequest, agency_id: int):
    return get_object_or_404(Agency, pk=agency_id)


@router.get("/{agency_id}/branches", response=list[BranchOut])
def list_branches(request: HttpRequest, agency_id: int):
    return list(Branch.objects.filter(agency_id=agency_id))
