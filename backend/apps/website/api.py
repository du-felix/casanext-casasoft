"""Ninja API endpoints for the website feature (D1).

These are AUTHENTICATED Ninja endpoints used by the Settings → Public Website tab.
They are NOT the server-rendered public views — those live in views.py.

Mounted in casanext/api.py as:
    api.add_router("/website/", website_router)
"""

from typing import Optional

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Router, Schema

from apps.agencies.models import Agency

from .models import WebsiteConfig

router = Router(tags=["website"])


class WebsiteConfigOut(Schema):
    is_public: bool
    custom_domain: str
    tagline: str
    faq_json: list
    agency_slug: str
    public_url: str


class WebsiteConfigIn(Schema):
    is_public: Optional[bool] = None
    custom_domain: Optional[str] = None
    tagline: Optional[str] = None
    faq_json: Optional[list] = None


def _public_url(agency: Agency, request: HttpRequest) -> str:
    base = request.build_absolute_uri("/")
    return f"{base}a/{agency.slug}/"


@router.get("/config", response=WebsiteConfigOut)
def get_website_config(request: HttpRequest):
    """Return the current agency's website config (creates it if missing)."""
    agency = get_object_or_404(Agency, pk=request.user.agency_id)
    cfg, _ = WebsiteConfig.objects.get_or_create(agency=agency)
    return WebsiteConfigOut(
        is_public=cfg.is_public,
        custom_domain=cfg.custom_domain,
        tagline=cfg.tagline,
        faq_json=cfg.faq_json or [],
        agency_slug=agency.slug,
        public_url=_public_url(agency, request),
    )


@router.patch("/config", response=WebsiteConfigOut)
def update_website_config(request: HttpRequest, payload: WebsiteConfigIn):
    """Update the current agency's website config."""
    agency = get_object_or_404(Agency, pk=request.user.agency_id)
    cfg, _ = WebsiteConfig.objects.get_or_create(agency=agency)
    data = payload.dict(exclude_unset=True)
    for k, v in data.items():
        setattr(cfg, k, v)
    cfg.save()
    return WebsiteConfigOut(
        is_public=cfg.is_public,
        custom_domain=cfg.custom_domain,
        tagline=cfg.tagline,
        faq_json=cfg.faq_json or [],
        agency_slug=agency.slug,
        public_url=_public_url(agency, request),
    )
