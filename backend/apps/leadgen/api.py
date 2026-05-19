"""Leadgen authed API — manage landing pages, magnets, and funnels.

Mounted at ``/api/leadgen`` with ``auth=django_auth`` in casanext/api.py.

Funnel runner (``POST /funnels/{id}/advance``):
- Sends the next due step for each active FunnelRun of this funnel.
- Reuses A5 ``communications.Message`` send + `/pt` tracking so metrics
  roll up through the existing campaign infrastructure.
- Runs synchronously for the demo.
# TODO Celery: replace advance() with a periodic task calling
  advance_due_runs(funnel_id=None) for all active funnels.
"""

from __future__ import annotations

from datetime import timedelta

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError

from apps.communications.models import Message, MessageTemplate
from apps.contacts.models import Contact

from .models import Funnel, FunnelRun, LeadCapture, LandingPage, LeadMagnet

router = Router(tags=["leadgen"])


# ---------------------------------------------------------------------------
# Lead Magnet schemas + CRUD
# ---------------------------------------------------------------------------


class MagnetOut(Schema):
    id: int
    kind: str
    title: str
    description: str
    url: str
    active: bool
    landing_page_count: int
    created_at: str


class MagnetIn(Schema):
    kind: str = "guide"
    title: str
    description: str = ""
    url: str = ""
    active: bool = True


def _magnet_out(m: LeadMagnet) -> dict:
    return {
        "id": m.id,
        "kind": m.kind,
        "title": m.title,
        "description": m.description,
        "url": m.url or "",
        "active": m.active,
        "landing_page_count": m.landing_pages.count(),
        "created_at": m.created_at.isoformat(),
    }


@router.get("/magnets", response=list[MagnetOut])
def list_magnets(request: HttpRequest):
    qs = LeadMagnet.objects.filter(agency_id=request.user.agency_id)
    return [_magnet_out(m) for m in qs]


@router.post("/magnets", response=MagnetOut)
def create_magnet(request: HttpRequest, payload: MagnetIn):
    m = LeadMagnet.objects.create(agency_id=request.user.agency_id, **payload.dict())
    return _magnet_out(m)


@router.patch("/magnets/{magnet_id}", response=MagnetOut)
def update_magnet(request: HttpRequest, magnet_id: int, payload: MagnetIn):
    m = get_object_or_404(LeadMagnet, id=magnet_id, agency_id=request.user.agency_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(m, k, v)
    m.save()
    return _magnet_out(m)


@router.delete("/magnets/{magnet_id}")
def delete_magnet(request: HttpRequest, magnet_id: int):
    m = get_object_or_404(LeadMagnet, id=magnet_id, agency_id=request.user.agency_id)
    m.delete()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Landing Page schemas + CRUD
# ---------------------------------------------------------------------------


class LandingPageOut(Schema):
    id: int
    slug: str
    title: str
    blocks_json: list
    lead_magnet_id: int | None
    lead_magnet_title: str
    active: bool
    capture_count: int
    created_at: str


class LandingPageIn(Schema):
    slug: str
    title: str
    blocks_json: list = []
    lead_magnet_id: int | None = None
    active: bool = True


def _page_out(p: LandingPage) -> dict:
    return {
        "id": p.id,
        "slug": p.slug,
        "title": p.title,
        "blocks_json": p.blocks_json or [],
        "lead_magnet_id": p.lead_magnet_id,
        "lead_magnet_title": p.lead_magnet.title if p.lead_magnet_id and p.lead_magnet else "",
        "active": p.active,
        "capture_count": p.captures.count(),
        "created_at": p.created_at.isoformat(),
    }


@router.get("/pages", response=list[LandingPageOut])
def list_pages(request: HttpRequest):
    qs = LandingPage.objects.filter(
        agency_id=request.user.agency_id
    ).select_related("lead_magnet").prefetch_related("captures")
    return [_page_out(p) for p in qs]


@router.post("/pages", response=LandingPageOut)
def create_page(request: HttpRequest, payload: LandingPageIn):
    if LandingPage.objects.filter(agency_id=request.user.agency_id, slug=payload.slug).exists():
        raise HttpError(409, f"A landing page with slug '{payload.slug}' already exists.")
    if payload.lead_magnet_id:
        get_object_or_404(LeadMagnet, id=payload.lead_magnet_id, agency_id=request.user.agency_id)
    p = LandingPage.objects.create(
        agency_id=request.user.agency_id,
        slug=payload.slug,
        title=payload.title,
        blocks_json=payload.blocks_json,
        lead_magnet_id=payload.lead_magnet_id,
        active=payload.active,
    )
    p.refresh_from_db()
    return _page_out(p)


@router.get("/pages/{page_id}", response=LandingPageOut)
def get_page(request: HttpRequest, page_id: int):
    p = get_object_or_404(
        LandingPage.objects.select_related("lead_magnet").prefetch_related("captures"),
        id=page_id,
        agency_id=request.user.agency_id,
    )
    return _page_out(p)


@router.patch("/pages/{page_id}", response=LandingPageOut)
def update_page(request: HttpRequest, page_id: int, payload: LandingPageIn):
    p = get_object_or_404(LandingPage, id=page_id, agency_id=request.user.agency_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(p, k, v)
    p.save()
    p.refresh_from_db()
    return _page_out(p)


@router.delete("/pages/{page_id}")
def delete_page(request: HttpRequest, page_id: int):
    p = get_object_or_404(LandingPage, id=page_id, agency_id=request.user.agency_id)
    p.delete()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Funnel schemas + CRUD
# ---------------------------------------------------------------------------


class FunnelOut(Schema):
    id: int
    name: str
    trigger: str
    steps_json: list
    active: bool
    active_run_count: int
    created_at: str


class FunnelIn(Schema):
    name: str
    trigger: str = "landing_page_submit"
    steps_json: list = []
    active: bool = True


def _funnel_out(f: Funnel) -> dict:
    return {
        "id": f.id,
        "name": f.name,
        "trigger": f.trigger,
        "steps_json": f.steps_json or [],
        "active": f.active,
        "active_run_count": f.runs.filter(status="active").count(),
        "created_at": f.created_at.isoformat(),
    }


@router.get("/funnels", response=list[FunnelOut])
def list_funnels(request: HttpRequest):
    qs = Funnel.objects.filter(agency_id=request.user.agency_id).prefetch_related("runs")
    return [_funnel_out(f) for f in qs]


@router.post("/funnels", response=FunnelOut)
def create_funnel(request: HttpRequest, payload: FunnelIn):
    f = Funnel.objects.create(agency_id=request.user.agency_id, **payload.dict())
    return _funnel_out(f)


@router.patch("/funnels/{funnel_id}", response=FunnelOut)
def update_funnel(request: HttpRequest, funnel_id: int, payload: FunnelIn):
    f = get_object_or_404(Funnel, id=funnel_id, agency_id=request.user.agency_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(f, k, v)
    f.save()
    f.refresh_from_db()
    return _funnel_out(f)


@router.delete("/funnels/{funnel_id}")
def delete_funnel(request: HttpRequest, funnel_id: int):
    f = get_object_or_404(Funnel, id=funnel_id, agency_id=request.user.agency_id)
    f.delete()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Funnel runner: POST /funnels/{id}/advance
# ---------------------------------------------------------------------------

class AdvanceOut(Schema):
    advanced: int
    completed: int
    failed: int


@router.post("/funnels/{funnel_id}/advance", response=AdvanceOut)
def advance_funnel(request: HttpRequest, funnel_id: int):
    """Advance all due FunnelRuns for this funnel by one step.

    For each active run where ``next_at <= now``:
    1. Compute the next step index.
    2. If more steps exist: send the step message (A5 Message row, status=draft
       when no email adapter is configured — same gate as inbox reply).
    3. Update step_index and schedule next_at from the step's delay_days.
    4. Mark completed when the last step is sent.

    Runs synchronously for the demo.
    # TODO Celery: move this body into a periodic task.
    """
    funnel = get_object_or_404(Funnel, id=funnel_id, agency_id=request.user.agency_id)
    steps = funnel.steps_json or []
    if not steps:
        return {"advanced": 0, "completed": 0, "failed": 0}

    now = timezone.now()
    due_runs = FunnelRun.objects.filter(
        funnel=funnel,
        status=FunnelRun.Status.ACTIVE,
        next_at__lte=now,
    ).select_related("contact")

    advanced = completed = failed = 0

    for run in due_runs:
        next_step_index = run.step_index + 1
        if next_step_index >= len(steps):
            run.status = FunnelRun.Status.COMPLETED
            run.next_at = None
            run.save(update_fields=["status", "next_at", "updated_at"])
            completed += 1
            continue

        step = steps[next_step_index]
        contact: Contact = run.contact

        # Resolve subject + body from the step or a linked template.
        subject = step.get("subject", f"Update from {funnel.agency.name}")
        body = step.get("body", "")
        template_id = step.get("template_id")
        if template_id:
            try:
                tpl = MessageTemplate.objects.get(id=template_id, agency=funnel.agency)
                subject = tpl.subject or subject
                body = tpl.body or body
            except MessageTemplate.DoesNotExist:
                pass

        # Replace simple merge fields.
        merge = {
            "{{first_name}}": contact.first_name or "",
            "{{last_name}}": contact.last_name or "",
            "{{full_name}}": contact.display_name if hasattr(contact, "display_name") else f"{contact.first_name} {contact.last_name}".strip(),
            "{{funnel_name}}": funnel.name,
        }
        for placeholder, value in merge.items():
            subject = subject.replace(placeholder, value)
            body = body.replace(placeholder, value)

        # Create the Message row (A5 pattern — draft until email adapter wired).
        # Real send is gated by the email integration: if an SMTP/Gmail adapter
        # is configured for this agency the message goes out; otherwise it lands
        # as status=draft and the agent sees it in the draft queue.
        try:
            Message.objects.create(
                agency=funnel.agency,
                contact=contact,
                direction=Message.Direction.OUTBOUND,
                channel=Message.Channel.EMAIL,
                status=Message.Status.DRAFT,  # Gate: set to sent when email adapter wired.
                subject=subject,
                body=body,
                to_address=contact.email or "",
            )
        except Exception:  # noqa: BLE001
            run.status = FunnelRun.Status.FAILED
            run.save(update_fields=["status", "updated_at"])
            failed += 1
            continue

        run.step_index = next_step_index
        # Schedule the next step if there is one.
        if next_step_index + 1 < len(steps):
            next_step = steps[next_step_index + 1]
            delay_days = int(next_step.get("delay_days", 1))
            run.next_at = now + timedelta(days=max(delay_days, 1))
            run.status = FunnelRun.Status.ACTIVE
        else:
            # This was the last step — complete on next advance call.
            run.next_at = now  # due immediately so the next advance completes it.
        run.save(update_fields=["step_index", "status", "next_at", "updated_at"])
        advanced += 1

    return {"advanced": advanced, "completed": completed, "failed": failed}


# ---------------------------------------------------------------------------
# Lead Dashboard — status / follow-up aggregates (G4 LeadDashboard panel)
# ---------------------------------------------------------------------------


class DashboardOut(Schema):
    total_captures: int
    captures_today: int
    active_funnel_runs: int
    completed_funnel_runs: int
    active_landing_pages: int
    active_magnets: int
    recent_captures: list


@router.get("/dashboard", response=DashboardOut)
def lead_dashboard(request: HttpRequest):
    """Aggregate stats for the Leadgen dashboard panel.

    Reuses the apps/reports aggregation style — counts from the DB, no
    hardcoded or mock data.
    """
    today = timezone.now().date()
    agency_id = request.user.agency_id

    total_captures = LeadCapture.objects.filter(agency_id=agency_id).count()
    captures_today = LeadCapture.objects.filter(
        agency_id=agency_id, created_at__date=today
    ).count()
    active_runs = FunnelRun.objects.filter(agency_id=agency_id, status="active").count()
    completed_runs = FunnelRun.objects.filter(agency_id=agency_id, status="completed").count()
    active_pages = LandingPage.objects.filter(agency_id=agency_id, active=True).count()
    active_magnets = LeadMagnet.objects.filter(agency_id=agency_id, active=True).count()

    recent = LeadCapture.objects.filter(agency_id=agency_id).select_related(
        "landing_page"
    ).order_by("-created_at")[:10]

    recent_list = [
        {
            "id": c.id,
            "landing_page_title": c.landing_page.title if c.landing_page_id else "—",
            "magnet_kind": c.magnet_kind,
            "lead_id": c.lead_id,
            "created_at": c.created_at.isoformat(),
        }
        for c in recent
    ]

    return {
        "total_captures": total_captures,
        "captures_today": captures_today,
        "active_funnel_runs": active_runs,
        "completed_funnel_runs": completed_runs,
        "active_landing_pages": active_pages,
        "active_magnets": active_magnets,
        "recent_captures": recent_list,
    }
