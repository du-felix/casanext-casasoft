"""Analytics computed from the live DB.

Replaces the hardcoded series in Reports.tsx / Dashboard.tsx. Series that have
no real source (portal view counts) return `null` — the frontend renders an
empty state rather than a fake number.
"""

from datetime import datetime, timedelta
from decimal import Decimal

from django.db.models import Avg, Count, F, Sum
from django.db.models.functions import TruncMonth
from django.http import HttpRequest
from django.utils import timezone
from ninja import Router, Schema

from apps.leads.models import Lead
from apps.properties.models import PortalPublication, Property
from apps.viewings.models import Viewing

router = Router(tags=["reports"])


# ---------- Schemas ----------------------------------------------------------


class RevenuePoint(Schema):
    month: str  # YYYY-MM-01
    value: float
    deals: int


class SourceRow(Schema):
    source: str
    count: int


class AgentRow(Schema):
    user_id: int | None
    name: str
    leads_open: int
    leads_won: int
    leads_lost: int
    viewings: int
    pipeline_value: float


class DomBucket(Schema):
    bucket: str
    count: int


class PortalRow(Schema):
    portal: str
    active: int
    queued: int
    error: int
    # view metrics are explicitly null — no source for them until partner sync is wired
    views: int | None
    leads: int | None


# ---------- Helpers ----------------------------------------------------------


def _months_ago(n: int):
    today = timezone.now().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return today - timedelta(days=n * 31)


# ---------- Endpoints --------------------------------------------------------


@router.get("/revenue", response=list[RevenuePoint])
def revenue(request: HttpRequest, months: int = 12):
    """Revenue by month — sum of `estimated_value` for won leads.

    Uses lead.updated_at as a stand-in for "closed at" (no separate field yet).
    """
    since = _months_ago(months)
    rows = (
        Lead.objects.filter(
            agency_id=request.user.agency_id,
            stage="won",
            updated_at__gte=since,
        )
        .annotate(m=TruncMonth("updated_at"))
        .values("m")
        .annotate(value=Sum("estimated_value"), deals=Count("id"))
        .order_by("m")
    )
    return [
        {
            "month": r["m"].strftime("%Y-%m-01") if r["m"] else "",
            "value": float(r["value"] or Decimal(0)),
            "deals": r["deals"],
        }
        for r in rows
    ]


@router.get("/sources", response=list[SourceRow])
def sources(request: HttpRequest):
    """Lead source breakdown."""
    rows = (
        Lead.objects.filter(agency_id=request.user.agency_id)
        .values("source")
        .annotate(count=Count("id"))
        .order_by("-count")
    )
    return [{"source": r["source"] or "unknown", "count": r["count"]} for r in rows]


@router.get("/agent-performance", response=list[AgentRow])
def agent_performance(request: HttpRequest):
    """Per-agent leads + viewings counts.

    Joins against Lead.assigned_to. Agents with zero activity are omitted.
    """
    from collections import defaultdict
    from apps.accounts.models import User

    agency_id = request.user.agency_id
    rows: dict[int | None, dict] = defaultdict(
        lambda: {
            "user_id": None,
            "name": "Unassigned",
            "leads_open": 0,
            "leads_won": 0,
            "leads_lost": 0,
            "viewings": 0,
            "pipeline_value": 0.0,
        }
    )

    users = {u.id: u for u in User.objects.filter(agency_id=agency_id)}

    for lead in Lead.objects.filter(agency_id=agency_id).only(
        "id", "assigned_to_id", "stage", "estimated_value"
    ):
        uid = lead.assigned_to_id
        bucket = rows[uid]
        bucket["user_id"] = uid
        if uid and uid in users:
            bucket["name"] = users[uid].display_name or users[uid].email or f"User {uid}"
        if lead.stage == "won":
            bucket["leads_won"] += 1
        elif lead.stage == "lost":
            bucket["leads_lost"] += 1
        else:
            bucket["leads_open"] += 1
            if lead.estimated_value:
                bucket["pipeline_value"] += float(lead.estimated_value)

    viewing_counts = (
        Viewing.objects.filter(property__agency_id=agency_id)
        .values("agent_id")
        .annotate(n=Count("id"))
    )
    for v in viewing_counts:
        rows[v["agent_id"]]["viewings"] = v["n"]
        rows[v["agent_id"]]["user_id"] = v["agent_id"]
        if v["agent_id"] in users and rows[v["agent_id"]]["name"] == "Unassigned":
            rows[v["agent_id"]]["name"] = users[v["agent_id"]].display_name or users[v["agent_id"]].email

    return sorted(rows.values(), key=lambda r: r["leads_won"] + r["leads_open"], reverse=True)


@router.get("/days-on-market", response=list[DomBucket])
def days_on_market(request: HttpRequest):
    """Histogram of how long active properties have been published."""
    now = timezone.now()
    bounds = [(0, 30, "0–30 d"), (31, 60, "31–60 d"), (61, 90, "61–90 d"), (91, 180, "91–180 d"), (181, 99999, "180+ d")]
    counts = {label: 0 for _, _, label in bounds}
    for p in Property.objects.filter(agency_id=request.user.agency_id, status="active", published_at__isnull=False):
        delta = (now - p.published_at).days
        for lo, hi, label in bounds:
            if lo <= delta <= hi:
                counts[label] += 1
                break
    return [{"bucket": label, "count": counts[label]} for _, _, label in bounds]


@router.get("/portal-performance", response=list[PortalRow])
def portal_performance(request: HttpRequest):
    """Count of publications per portal, by status.

    Views / leads are returned as null — we don't have a source for those until
    portal sync is wired. The frontend renders an empty-state for those columns
    instead of fabricating numbers.
    """
    rows = (
        PortalPublication.objects.filter(property__agency_id=request.user.agency_id)
        .values("portal", "status")
        .annotate(n=Count("id"))
    )
    bucket: dict[str, dict] = {}
    for r in rows:
        b = bucket.setdefault(
            r["portal"],
            {"portal": r["portal"], "active": 0, "queued": 0, "error": 0, "views": None, "leads": None},
        )
        if r["status"] in b:
            b[r["status"]] = r["n"]
    return sorted(bucket.values(), key=lambda x: x["active"], reverse=True)
