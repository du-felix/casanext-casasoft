"""Leads / Pipeline API."""

from decimal import Decimal

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Query, Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

try:
    from apps.openapi.events import emit as emit_webhook
except Exception:  # noqa: BLE001 — webhook emission is best-effort

    def emit_webhook(*args, **kwargs):  # type: ignore[misc]
        return None

from .models import Lead

router = Router(tags=["leads"])


class LeadFilters(Schema):
    q: str | None = None
    stage: str | None = None
    source: str | None = None
    assigned_to: int | None = None


class LeadOut(Schema):
    id: int
    title: str
    stage: str
    source: str
    contact_id: int
    contact_name: str
    property_id: int | None
    property_title: str | None
    assigned_to_id: int | None
    estimated_value: Decimal | None
    expected_commission: Decimal | None
    probability: int
    expected_close_date: str | None
    notes: str
    created_at: str
    updated_at: str


class LeadIn(Schema):
    title: str
    contact_id: int
    property_id: int | None = None
    stage: str = "new"
    source: str = "website"
    estimated_value: Decimal | None = None
    expected_commission: Decimal | None = None
    probability: int = 10
    expected_close_date: str | None = None
    notes: str = ""


class StageUpdate(Schema):
    stage: str


@router.get("/", response=list[LeadOut])
@paginate(LimitOffsetPagination)
def list_leads(request: HttpRequest, filters: LeadFilters = Query(...)):  # noqa: B008
    qs = Lead.objects.select_related("contact", "property", "assigned_to")
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    if filters.q:
        qs = qs.filter(title__icontains=filters.q)
    if filters.stage:
        qs = qs.filter(stage=filters.stage)
    if filters.source:
        qs = qs.filter(source=filters.source)
    if filters.assigned_to:
        qs = qs.filter(assigned_to_id=filters.assigned_to)

    return [_lead_dict(lead) for lead in qs]


@router.get("/kanban")
def kanban(request: HttpRequest):
    """Return leads grouped by stage for the kanban view."""
    qs = Lead.objects.select_related("contact", "property", "assigned_to")
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    from .models import Stage

    columns = []
    for stage_value, stage_label in Stage.choices:
        leads = [_lead_dict(lead) for lead in qs.filter(stage=stage_value)]
        columns.append(
            {
                "stage": stage_value,
                "label": stage_label,
                "count": len(leads),
                "total_value": sum(
                    float(lead["estimated_value"] or 0) for lead in leads
                ),
                "leads": leads,
            }
        )
    return {"columns": columns}


@router.get("/{lead_id}", response=LeadOut)
def get_lead(request: HttpRequest, lead_id: int):
    lead = get_object_or_404(
        Lead.objects.select_related("contact", "property", "assigned_to"), pk=lead_id
    )
    return _lead_dict(lead)


@router.post("/", response=LeadOut)
def create_lead(request: HttpRequest, payload: LeadIn):
    lead = Lead.objects.create(
        agency_id=request.user.agency_id,
        assigned_to=request.user,
        **payload.dict(),
    )
    out = _lead_dict(lead)
    emit_webhook(lead.agency_id, "lead.created", out)
    return out


@router.patch("/{lead_id}/stage", response=LeadOut)
def update_stage(request: HttpRequest, lead_id: int, payload: StageUpdate):
    lead = get_object_or_404(
        Lead.objects.select_related("contact", "property"), pk=lead_id
    )
    old_stage = lead.stage
    lead.stage = payload.stage
    lead.save(update_fields=["stage", "updated_at"])

    if payload.stage != old_stage:
        from apps.contacts.activity import log
        from .models import Stage

        labels = dict(Stage.choices)
        log(
            contact_id=lead.contact_id,
            kind="status_change",
            title=f"Lead stage: {labels.get(old_stage, old_stage)} → "
            f"{labels.get(lead.stage, lead.stage)}",
            body=lead.title,
            related_property=lead.property_id,
            user=request.user,
        )
    out = _lead_dict(lead)
    emit_webhook(
        lead.agency_id,
        "lead.stage_changed",
        {"from": old_stage, "to": lead.stage, "lead": out},
    )
    emit_webhook(lead.agency_id, "lead.updated", out)
    return out


def _lead_dict(lead: Lead) -> dict:
    return {
        "id": lead.id,
        "title": lead.title,
        "stage": lead.stage,
        "source": lead.source,
        "contact_id": lead.contact_id,
        "contact_name": lead.contact.display_name if lead.contact else "",
        "property_id": lead.property_id,
        "property_title": lead.property.title if lead.property else None,
        "assigned_to_id": lead.assigned_to_id,
        "estimated_value": lead.estimated_value,
        "expected_commission": lead.expected_commission,
        "probability": lead.probability,
        "expected_close_date": lead.expected_close_date.isoformat()
        if lead.expected_close_date
        else None,
        "notes": lead.notes,
        "created_at": lead.created_at.isoformat(),
        "updated_at": lead.updated_at.isoformat(),
    }
