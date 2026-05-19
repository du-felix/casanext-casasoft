"""Viewings & calendar API."""

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Query, Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

try:
    from apps.openapi.events import emit as emit_webhook
except Exception:  # noqa: BLE001 — webhook emission is best-effort

    def emit_webhook(*args, **kwargs):  # type: ignore[misc]
        return None

from .models import Viewing

router = Router(tags=["viewings"])


class ViewingFilters(Schema):
    from_date: str | None = None
    to_date: str | None = None
    agent: int | None = None
    property_id: int | None = None
    status: str | None = None


class ViewingOut(Schema):
    id: int
    property_id: int
    property_title: str
    contact_id: int | None
    contact_name: str | None
    agent_id: int | None
    agent_name: str | None
    scheduled_at: str
    duration_minutes: int
    status: str
    outcome: str
    is_group_viewing: bool
    attendees_count: int
    feedback: str
    internal_notes: str
    reminder_sent: bool


class ViewingIn(Schema):
    property_id: int
    contact_id: int | None = None
    scheduled_at: str
    duration_minutes: int = 45
    status: str = "scheduled"
    is_group_viewing: bool = False
    attendees_count: int = 1
    internal_notes: str = ""


@router.get("/", response=list[ViewingOut])
@paginate(LimitOffsetPagination)
def list_viewings(request: HttpRequest, filters: ViewingFilters = Query(...)):  # noqa: B008
    qs = Viewing.objects.select_related("property", "contact", "agent")
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    if filters.from_date:
        qs = qs.filter(scheduled_at__gte=filters.from_date)
    if filters.to_date:
        qs = qs.filter(scheduled_at__lte=filters.to_date)
    if filters.agent:
        qs = qs.filter(agent_id=filters.agent)
    if filters.property_id:
        qs = qs.filter(property_id=filters.property_id)
    if filters.status:
        qs = qs.filter(status=filters.status)

    return [_viewing_dict(v) for v in qs]


@router.get("/upcoming")
def upcoming(request: HttpRequest, limit: int = 10):
    """Next N viewings — used on dashboard."""
    from django.utils import timezone

    qs = Viewing.objects.select_related("property", "contact", "agent").filter(
        scheduled_at__gte=timezone.now(),
        status__in=["scheduled", "confirmed"],
    )
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    return [_viewing_dict(v) for v in qs[:limit]]


@router.get("/{viewing_id}", response=ViewingOut)
def get_viewing(request: HttpRequest, viewing_id: int):
    v = get_object_or_404(
        Viewing.objects.select_related("property", "contact", "agent"), pk=viewing_id
    )
    return _viewing_dict(v)


@router.post("/", response=ViewingOut)
def create_viewing(request: HttpRequest, payload: ViewingIn):
    v = Viewing.objects.create(
        agency_id=request.user.agency_id,
        agent=request.user,
        **payload.dict(),
    )
    _log_viewing_activity(
        v,
        title=f"Viewing scheduled — {v.scheduled_at:%Y-%m-%d %H:%M}",
        user=request.user,
    )
    out = _viewing_dict(v)
    emit_webhook(v.agency_id, "viewing.created", out)
    return out


class ViewingStatusUpdate(Schema):
    status: str | None = None
    outcome: str | None = None
    feedback: str | None = None


@router.patch("/{viewing_id}", response=ViewingOut)
def update_viewing(request: HttpRequest, viewing_id: int, payload: ViewingStatusUpdate):
    """Update a viewing's status / outcome / feedback and auto-log it on the
    contact timeline."""
    v = get_object_or_404(
        Viewing.objects.select_related("property", "contact", "agent"), pk=viewing_id
    )
    changed = []
    for field in ("status", "outcome", "feedback"):
        value = getattr(payload, field)
        if value is not None and value != getattr(v, field):
            setattr(v, field, value)
            changed.append(field)
    if changed:
        v.save(update_fields=[*changed, "updated_at"])
        prop = v.property.title if v.property else v.property_id
        bits = []
        if "status" in changed:
            bits.append(f"status → {v.get_status_display()}")
        if "outcome" in changed and v.outcome:
            bits.append(f"outcome → {v.get_outcome_display()}")
        _log_viewing_activity(
            v,
            title=f"Viewing updated — {prop}",
            body="; ".join(bits) or (v.feedback or ""),
            user=request.user,
        )
    return _viewing_dict(v)


def _log_viewing_activity(v: Viewing, *, title: str, body: str = "", user=None) -> None:
    from apps.contacts.activity import log

    log(
        contact_id=v.contact_id,
        kind="viewing",
        title=title,
        body=body,
        related_property=v.property_id,
        occurred_at=v.scheduled_at,
        user=user,
    )


def _viewing_dict(v: Viewing) -> dict:
    return {
        "id": v.id,
        "property_id": v.property_id,
        "property_title": v.property.title if v.property else "",
        "contact_id": v.contact_id,
        "contact_name": v.contact.display_name if v.contact else None,
        "agent_id": v.agent_id,
        "agent_name": v.agent.display_name if v.agent else None,
        "scheduled_at": v.scheduled_at.isoformat(),
        "duration_minutes": v.duration_minutes,
        "status": v.status,
        "outcome": v.outcome,
        "is_group_viewing": v.is_group_viewing,
        "attendees_count": v.attendees_count,
        "feedback": v.feedback,
        "internal_notes": v.internal_notes,
        "reminder_sent": v.reminder_sent,
    }
