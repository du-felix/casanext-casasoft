"""Website theme API — authenticated GET/PUT for the agency's public site theme.

Mounted at /api/website/... with django_auth so only logged-in users reach it.
Agency-scoped via request.user.agency_id — an agent can only read/write their
own agency's theme.
"""

from __future__ import annotations

from typing import Optional

from django.http import HttpRequest
from ninja import Router, Schema
from ninja.errors import HttpError

from .models import WebsiteTheme

router = Router(tags=["website"])


# ---------- Schemas -----------------------------------------------------------


class WebsiteThemeOut(Schema):
    accent: str
    palette_json: dict
    font: str
    layout: str
    hero_copy: str
    updated_at: Optional[str] = None


class WebsiteThemeIn(Schema):
    accent: Optional[str] = None
    palette_json: Optional[dict] = None
    font: Optional[str] = None
    layout: Optional[str] = None
    hero_copy: Optional[str] = None


# ---------- Helpers -----------------------------------------------------------

_VALID_FONTS = {"geist", "inter", "dm_sans", "lato", "open_sans"}
_VALID_LAYOUTS = {"grid", "masonry", "map_split"}


def _get_agency_id(request: HttpRequest) -> int:
    agency_id = getattr(request.user, "agency_id", None)
    if not agency_id:
        raise HttpError(403, "Your account is not linked to an agency.")
    return agency_id


def _theme_to_out(theme: WebsiteTheme) -> dict:
    return {
        "accent": theme.accent,
        "palette_json": theme.palette_json or {},
        "font": theme.font,
        "layout": theme.layout,
        "hero_copy": theme.hero_copy,
        "updated_at": theme.updated_at.isoformat() if theme.updated_at else None,
    }


# ---------- Endpoints ---------------------------------------------------------


@router.get("/theme", response=WebsiteThemeOut)
def get_theme(request: HttpRequest):
    """Return the agency's current website theme. Returns defaults if not yet set."""
    agency_id = _get_agency_id(request)
    try:
        theme = WebsiteTheme.objects.get(agency_id=agency_id)
    except WebsiteTheme.DoesNotExist:
        # Return safe defaults — identical to what the template already renders
        # with no customisation. The frontend shows these as the current state.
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
    """Create or update the agency's website theme. Partial updates are supported
    (omitted fields are left unchanged / keep their defaults)."""
    agency_id = _get_agency_id(request)

    theme, _ = WebsiteTheme.objects.get_or_create(
        agency_id=agency_id,
        defaults={
            "accent": "",
            "palette_json": {},
            "font": "geist",
            "layout": "grid",
            "hero_copy": "",
        },
    )

    if payload.accent is not None:
        # Accept empty string (= "use default") or a hex colour.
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
