"""Server-rendered agency website views.

D1 ships the full GEO-optimised agency site at /a/<slug>/. This file is the
home for those Django template views. G3 adds WebsiteTheme so the pages are
branded per agency.

When the WebsiteTheme for an agency exists its values are passed into the
template context; when it does not exist the templates fall back to the
existing --clay token defaults (additive — never breaks the no-theme path).
"""

from __future__ import annotations

from django.http import Http404, HttpRequest, HttpResponse
from django.shortcuts import get_object_or_404, render

from apps.agencies.models import Agency

from .models import WebsiteTheme


def _theme_context(agency: Agency) -> dict:
    """Return a context dict with theme variables for template consumption.

    Safe to call even when no WebsiteTheme row exists — returns empty strings
    that the template resolves to its built-in CSS fallbacks.
    """
    try:
        theme = agency.website_theme  # OneToOne reverse accessor
    except WebsiteTheme.DoesNotExist:
        theme = None

    if theme is None:
        return {
            "theme_accent": "",
            "theme_font": "geist",
            "theme_layout": "grid",
            "theme_hero_copy": "",
        }

    return {
        "theme_accent": theme.accent,
        "theme_font": theme.font,
        "theme_layout": theme.layout,
        "theme_hero_copy": theme.hero_copy,
    }


def agency_landing(request: HttpRequest, agency_slug: str) -> HttpResponse:
    """Agency public landing page at /a/<slug>/."""
    agency = get_object_or_404(Agency, slug=agency_slug)
    ctx = {"agency": agency, **_theme_context(agency)}
    return render(request, "website/agency_landing.html", ctx)
