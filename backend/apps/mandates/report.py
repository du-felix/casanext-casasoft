"""Owner-report aggregates + PDF (A4, reuses the A1 WeasyPrint pipeline)."""

from __future__ import annotations

from datetime import timedelta

from django.template.loader import render_to_string
from django.utils import timezone


def build_report_context(mandate, *, language: str = "de") -> dict:
    from apps.contacts.models import ContactActivity
    from apps.leads.models import Lead
    from apps.properties.models import PortalPublication
    from apps.viewings.models import Viewing

    prop = mandate.property
    agency = mandate.agency
    since = timezone.now() - timedelta(days=90)

    inquiries = Lead.objects.filter(property=prop).count()
    viewings = Viewing.objects.filter(property=prop).count()
    portals = list(
        PortalPublication.objects.filter(property=prop).values("portal", "status")
    )
    portals_live = sum(1 for p in portals if p["status"] == "published")

    days_on_market = "—"
    if prop.published_at:
        days_on_market = (timezone.now() - prop.published_at).days

    activities = [
        {"when": a.occurred_at.strftime("%Y-%m-%d"), "title": a.title}
        for a in ContactActivity.objects.filter(
            related_property=prop, occurred_at__gte=since
        ).order_by("-occurred_at")[:20]
    ]

    return {
        "property": prop,
        "agency": agency,
        "language": language,
        "accent": agency.accent_color or "#3B82F6",
        "period": f"Last 90 days · as of {timezone.now():%Y-%m-%d}",
        "kpis": {
            "inquiries": inquiries,
            "viewings": viewings,
            "days_on_market": days_on_market,
            "portals_live": portals_live,
        },
        "portals": portals,
        "activities": activities,
    }


def render_owner_report_pdf(mandate, *, language: str = "de") -> bytes:
    from weasyprint import HTML

    ctx = build_report_context(mandate, language=language)
    html = render_to_string("owner_report.html", ctx)
    return HTML(string=html).write_pdf()
