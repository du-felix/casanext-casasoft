"""Dashboard / overview stats endpoint."""

from datetime import date, timedelta

from django.db.models import Avg, Count, Q, Sum
from django.http import HttpRequest
from ninja import Router

from apps.contacts.models import Contact
from apps.leads.models import Lead
from apps.properties.models import Property
from apps.tasks.models import Task
from apps.viewings.models import Viewing
from apps.agencies.plz import flag_suspicious_plz

router = Router(tags=["dashboard"])


@router.get("/stats")
def stats(request: HttpRequest):
    """Aggregate everything the dashboard needs in one call."""
    agency_id = request.user.agency_id
    base_filter = Q() if request.user.is_superuser else Q(agency_id=agency_id)

    today = date.today()
    week_ahead = today + timedelta(days=7)
    next_30d = today + timedelta(days=30)

    properties = Property.objects.filter(base_filter)
    contacts = Contact.objects.filter(base_filter)
    leads = Lead.objects.filter(base_filter)
    viewings = Viewing.objects.filter(base_filter)
    tasks = Task.objects.filter(base_filter)

    # Birthdays in next 30 days
    birthdays_qs = contacts.exclude(birthdate__isnull=True)
    upcoming_birthdays = []
    for c in birthdays_qs:
        if not c.birthdate:
            continue
        bd_this_year = c.birthdate.replace(year=today.year)
        if today <= bd_this_year <= next_30d:
            upcoming_birthdays.append(
                {
                    "id": c.id,
                    "name": c.display_name,
                    "date": bd_this_year.isoformat(),
                    "days": (bd_this_year - today).days,
                }
            )
    upcoming_birthdays.sort(key=lambda b: b["days"])

    # Duplicate count
    from collections import defaultdict

    email_groups = defaultdict(list)
    for c in contacts.exclude(email=""):
        email_groups[c.email.lower()].append(c.id)
    duplicate_count = sum(1 for g in email_groups.values() if len(g) > 1)

    # Property stats by status
    by_status = dict(properties.values_list("status").annotate(c=Count("id")))

    # Pipeline value (open stages)
    open_pipeline = leads.exclude(stage__in=["won", "lost"]).aggregate(
        total=Sum("estimated_value"), count=Count("id")
    )

    # Lead stages distribution
    lead_stages = dict(leads.values_list("stage").annotate(c=Count("id")))

    # Days on market average
    dom_avg = properties.filter(status="active", published_at__isnull=False).count()

    # Viewings this week
    viewings_week = viewings.filter(scheduled_at__date__gte=today, scheduled_at__date__lte=week_ahead).count()

    # Open tasks
    open_tasks = tasks.filter(status="open").count()
    urgent_tasks = tasks.filter(status="open", priority="urgent").count()

    # Postal-code data quality
    bad_plz_count = _count_suspicious_plz(properties, contacts)

    return {
        "counts": {
            "properties_total": properties.count(),
            "properties_active": by_status.get("active", 0),
            "properties_draft": by_status.get("draft", 0),
            "properties_sold": by_status.get("sold", 0) + by_status.get("rented", 0),
            "contacts": contacts.count(),
            "leads_open": open_pipeline["count"] or 0,
            "viewings_week": viewings_week,
            "open_tasks": open_tasks,
            "urgent_tasks": urgent_tasks,
            "duplicate_groups": duplicate_count,
        },
        "pipeline_value": float(open_pipeline["total"] or 0),
        "lead_stages": [
            {"stage": stage, "count": count}
            for stage, count in lead_stages.items()
        ],
        "property_status": [
            {"status": s, "count": c} for s, c in by_status.items()
        ],
        "upcoming_birthdays": upcoming_birthdays[:8],
        "alerts": _build_alerts(properties, leads, viewings, today, bad_plz_count),
    }


def _count_suspicious_plz(properties, contacts) -> int:
    """Count Property + Contact records with suspicious Swiss PLZ values."""
    count = 0
    for p in properties.only("zip_code", "country"):
        if flag_suspicious_plz(p.zip_code, getattr(p, "country", "CH")):
            count += 1
    for c in contacts.only("zip_code", "country"):
        if flag_suspicious_plz(c.zip_code, getattr(c, "country", "CH")):
            count += 1
    return count


def _build_alerts(properties, leads, viewings, today, bad_plz_count: int = 0):
    """A few alert-worthy items for the dashboard."""
    alerts = []
    # Listings sitting too long
    six_months_ago = today - timedelta(days=180)
    stale = properties.filter(status="active", published_at__lt=six_months_ago).count()
    if stale > 0:
        alerts.append(
            {
                "kind": "warning",
                "title": f"{stale} listings active > 6 months",
                "body": "Consider price review or marketing refresh.",
            }
        )

    # Viewings without follow-up
    week_ago = today - timedelta(days=7)
    needs_followup = viewings.filter(
        status="completed",
        scheduled_at__date__gte=week_ago,
        outcome="",
    ).count()
    if needs_followup > 0:
        alerts.append(
            {
                "kind": "info",
                "title": f"{needs_followup} completed viewings without outcome",
                "body": "Record interest and next steps.",
            }
        )

    # Leads with no recent activity
    stale_leads = leads.filter(
        stage__in=["new", "qualified", "viewing", "offer"],
        updated_at__date__lt=today - timedelta(days=14),
    ).count()
    if stale_leads > 0:
        alerts.append(
            {
                "kind": "warning",
                "title": f"{stale_leads} stale leads (>14 days)",
                "body": "Reach out before they go cold.",
            }
        )

    # Postal-code data quality
    if bad_plz_count > 0:
        alerts.append(
            {
                "kind": "info",
                "title": f"{bad_plz_count} records with suspicious Swiss PLZ",
                "body": "Check properties and contacts for missing or malformed postal codes.",
            }
        )

    return alerts
