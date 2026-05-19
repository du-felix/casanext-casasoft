"""Server-rendered Django views for public landing pages.

Mounted in apps/leadgen/urls.py at /a/<agency_slug>/lp/<landing_slug>/.
The URL is included in backend/casanext/urls.py so it coexists with the
SPA and the /api/ prefix.

Crawlable-first: the page returns real HTML + semantic markup.
The lead-capture form progressively enhances with a fetch() call to the
Ninja public router; the form still works without JS via a Django fallback.
"""

from __future__ import annotations

from django.http import Http404, HttpRequest, HttpResponse
from django.shortcuts import render

from apps.agencies.models import Agency

from .models import LandingPage


def public_landing_page(request: HttpRequest, agency_slug: str, landing_slug: str) -> HttpResponse:
    """Render a landing page as crawlable HTML.

    The page resolves the landing page blocks from the database and renders
    them into a minimal Django template.  No authentication required.
    """
    agency = Agency.objects.filter(slug=agency_slug).first()
    if agency is None:
        raise Http404("Agency not found.")

    page = (
        LandingPage.objects.filter(agency=agency, slug=landing_slug, active=True)
        .select_related("lead_magnet")
        .first()
    )
    if page is None:
        raise Http404("Landing page not found.")

    # Build the submit URL that the JS fetch() call uses.
    # We point it to the Ninja public router endpoint.
    submit_url = f"/api/lp/{agency_slug}/{landing_slug}/submit"

    context = {
        "agency": agency,
        "page": page,
        "blocks": page.blocks_json or [],
        "lead_magnet_title": page.lead_magnet.title if page.lead_magnet_id and page.lead_magnet else "",
        "submit_url": submit_url,
    }
    return render(request, "leadgen/landing_page.html", context)
