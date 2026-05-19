"""Intelligence endpoints — outcome-learning loop + native CMA.

Session auth; tenancy is always `request.user.agency_id`. CMA numbers are
deterministic (see cma.compute_cma); the LLM only adds an optional narrative.
"""

from __future__ import annotations

from django.http import HttpRequest
from ninja import Router, Schema
from ninja.errors import HttpError

from .cma import compute_cma
from .models import CMAReport, Outcome

router = Router(tags=["intelligence"])


# ---------- Outcome recompute (shared with the management command) -----------


def recompute_outcomes(agency_id: int) -> dict:
    """Scan existing data and derive Outcome rows for one agency.

    Idempotent: get_or_create on (agency, kind, target_type, target_id), so
    re-running never duplicates. Returns per-kind created/total counts.

    # TODO: replace scan with event hooks + Celery — emit an Outcome the moment
    #       a Lead transitions to won/lost or a Property flips to sold/rented,
    #       instead of this periodic full-table sweep.
    """
    from apps.leads.models import Lead
    from apps.properties.models import Property

    created = {
        Outcome.KIND_LEAD_WON: 0,
        Outcome.KIND_LEAD_LOST: 0,
        Outcome.KIND_PROPERTY_SOLD: 0,
    }

    for lead in Lead.objects.filter(agency_id=agency_id, stage__in=["won", "lost"]).iterator():
        if lead.stage == "won":
            kind, result, value = Outcome.KIND_LEAD_WON, "won", lead.estimated_value
        else:
            kind, result, value = Outcome.KIND_LEAD_LOST, "lost", None
        _, was_created = Outcome.objects.get_or_create(
            agency_id=agency_id,
            kind=kind,
            target_type="lead",
            target_id=lead.id,
            defaults={
                "result": result,
                "value": value,
                "features_json": {
                    "source": lead.source,
                    "probability": lead.probability,
                    "lost_reason": lead.lost_reason or None,
                },
            },
        )
        if was_created:
            created[kind] += 1

    for prop in Property.objects.filter(
        agency_id=agency_id, status__in=["sold", "rented"]
    ).iterator():
        _, was_created = Outcome.objects.get_or_create(
            agency_id=agency_id,
            kind=Outcome.KIND_PROPERTY_SOLD,
            target_type="property",
            target_id=prop.id,
            defaults={
                "result": prop.status,
                "value": prop.price,
                "features_json": {
                    "property_type": prop.property_type,
                    "offer_type": prop.offer_type,
                    "city": prop.city,
                    "living_surface": prop.living_surface,
                },
            },
        )
        if was_created:
            created[Outcome.KIND_PROPERTY_SOLD] += 1

    totals = {
        k: Outcome.objects.filter(agency_id=agency_id, kind=k).count()
        for k in created
    }
    return {"created": created, "totals": totals}


# ---------- Schemas ----------------------------------------------------------


class CMAIn(Schema):
    property_id: int


class CMAOut(Schema):
    low: float
    mid: float
    high: float
    confidence: float
    narrative: str
    comparable_count: int


class RecomputeOut(Schema):
    created: dict
    totals: dict


class SummaryOut(Schema):
    counts: dict
    win_rate: float
    total_leads_decided: int


# ---------- CMA endpoints ----------------------------------------------------


@router.post("/cma", response=CMAOut)
def create_cma(request: HttpRequest, payload: CMAIn):
    from apps.properties.models import Property

    prop = Property.objects.filter(
        id=payload.property_id, agency_id=request.user.agency_id
    ).first()
    if not prop:
        raise HttpError(404, "Property not found")

    result = compute_cma(prop)
    CMAReport.objects.create(
        property=prop,
        agency_id=request.user.agency_id,
        low=result["low"],
        mid=result["mid"],
        high=result["high"],
        confidence=result["confidence"],
        narrative=result["narrative"],
        comparables_json=result["comparables"],
    )
    return {
        "low": float(result["low"]),
        "mid": float(result["mid"]),
        "high": float(result["high"]),
        "confidence": result["confidence"],
        "narrative": result["narrative"],
        "comparable_count": result["comparable_count"],
    }


@router.get("/cma/{property_id}", response=CMAOut)
def latest_cma(request: HttpRequest, property_id: int):
    report = (
        CMAReport.objects.filter(
            property_id=property_id, agency_id=request.user.agency_id
        )
        .order_by("-created_at")
        .first()
    )
    if not report:
        raise HttpError(404, "No CMA report for this property")
    return {
        "low": float(report.low),
        "mid": float(report.mid),
        "high": float(report.high),
        "confidence": report.confidence,
        "narrative": report.narrative,
        "comparable_count": len(report.comparables_json or []),
    }


# ---------- Outcome endpoints ------------------------------------------------


@router.post("/outcomes/recompute", response=RecomputeOut)
def outcomes_recompute(request: HttpRequest):
    return recompute_outcomes(request.user.agency_id)


@router.get("/outcomes/summary", response=SummaryOut)
def outcomes_summary(request: HttpRequest):
    agency_id = request.user.agency_id
    counts = {
        kind: Outcome.objects.filter(agency_id=agency_id, kind=kind).count()
        for kind, _ in Outcome.KIND_CHOICES
    }
    won = counts.get(Outcome.KIND_LEAD_WON, 0)
    lost = counts.get(Outcome.KIND_LEAD_LOST, 0)
    decided = won + lost
    win_rate = round(won / decided, 3) if decided else 0.0
    return {
        "counts": counts,
        "win_rate": win_rate,
        "total_leads_decided": decided,
    }
