"""Ninja API endpoints for the website feature (D1).

These are AUTHENTICATED Ninja endpoints used by the Settings → Public Website tab.
They are NOT the server-rendered public views — those live in views.py.

Mounted in casanext/api.py as:
    api.add_router("/website/", website_router)
"""

from typing import Any, Optional

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Router, Schema

from apps.agencies.models import Agency

from .models import WebsiteConfig, WebsiteTheme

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


# ---------------------------------------------------------------------------
# G3 — Website theme (accent colour, font, layout, hero copy)
# ---------------------------------------------------------------------------

_VALID_FONTS = {"geist", "inter", "dm_sans", "lato", "open_sans"}
_VALID_LAYOUTS = {"grid", "masonry", "map_split"}


class WebsiteThemeOut(Schema):
    accent: str
    palette_json: Any
    font: str
    layout: str
    hero_copy: str
    updated_at: Optional[str] = None


class WebsiteThemeIn(Schema):
    accent: Optional[str] = None
    palette_json: Optional[Any] = None
    font: Optional[str] = None
    layout: Optional[str] = None
    hero_copy: Optional[str] = None


def _theme_to_out(theme: WebsiteTheme) -> dict:
    return {
        "accent": theme.accent,
        "palette_json": theme.palette_json or {},
        "font": theme.font,
        "layout": theme.layout,
        "hero_copy": theme.hero_copy,
        "updated_at": theme.updated_at.isoformat() if theme.updated_at else None,
    }


@router.get("/theme", response=WebsiteThemeOut)
def get_theme(request: HttpRequest):
    """Return the agency's current website theme. Returns defaults when not yet configured."""
    agency = get_object_or_404(Agency, pk=request.user.agency_id)
    try:
        theme = WebsiteTheme.objects.get(agency=agency)
    except WebsiteTheme.DoesNotExist:
        return {
            "accent": "",
            "palette_json": {},
            "font": "geist",
            "layout": "grid",
            "hero_copy": "",
            "updated_at": None,
        }
    return _theme_to_out(theme)


@router.put("/theme", response=WebsiteThemeOut)
def put_theme(request: HttpRequest, payload: WebsiteThemeIn):
    """Create or update the agency's website theme. Omitted fields keep their current values."""
    from ninja.errors import HttpError

    agency = get_object_or_404(Agency, pk=request.user.agency_id)
    theme, _ = WebsiteTheme.objects.get_or_create(
        agency=agency,
        defaults={"accent": "", "palette_json": {}, "font": "geist", "layout": "grid", "hero_copy": ""},
    )

    if payload.accent is not None:
        accent = payload.accent.strip()
        if accent and not accent.startswith("#"):
            raise HttpError(422, "accent must be a hex colour string starting with '#' or empty.")
        theme.accent = accent[:20]

    if payload.font is not None:
        if payload.font not in _VALID_FONTS:
            raise HttpError(422, f"font must be one of: {', '.join(sorted(_VALID_FONTS))}")
        theme.font = payload.font

    if payload.layout is not None:
        if payload.layout not in _VALID_LAYOUTS:
            raise HttpError(422, f"layout must be one of: {', '.join(sorted(_VALID_LAYOUTS))}")
        theme.layout = payload.layout

    if payload.hero_copy is not None:
        theme.hero_copy = payload.hero_copy[:300]

    if payload.palette_json is not None:
        theme.palette_json = payload.palette_json

    theme.save()
    return _theme_to_out(theme)
