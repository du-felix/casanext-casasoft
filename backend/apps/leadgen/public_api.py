"""Leadgen PUBLIC router — unauthenticated landing page + lead capture.

Mounted at ``/api/lp`` in casanext/api.py WITHOUT auth so anonymous visitors
can reach it. Rate-limited per IP via ``apps.public.throttle.throttle``.

Two endpoints:
- GET  /lp/{agency_slug}/{landing_slug}     — return page blocks for rendering
- POST /lp/{agency_slug}/{landing_slug}/submit — capture a real Lead(source=website)

No fake toasts, no setTimeout.  Real DB writes or honest error responses.
"""

from __future__ import annotations

from django.http import HttpRequest
from ninja import Router, Schema
from ninja.errors import HttpError

from apps.agencies.models import Agency
from apps.contacts.models import Contact
from apps.leads.models import Lead, Source, Stage
from apps.public.throttle import throttle

from .models import Funnel, FunnelRun, LeadCapture, LandingPage

leadgen_public_router = Router(tags=["leadgen-public"])


# ---------------------------------------------------------------------------
# GET /lp/{agency_slug}/{landing_slug}  — serve page blocks
# ---------------------------------------------------------------------------


class LandingPagePublicOut(Schema):
    id: int
    title: str
    blocks_json: list
    lead_magnet_kind: str
    lead_magnet_title: str


@leadgen_public_router.get("/{agency_slug}/{landing_slug}", response=LandingPagePublicOut, auth=None)
def get_landing_page(request: HttpRequest, agency_slug: str, landing_slug: str):
    """Return page blocks for client-side rendering.

    Clients (SPA or a server-rendered view) use this to render the landing
    page without a Django template dependency.  The blocks_json list drives
    layout; see LandingPage.blocks_json docstring for the block schema.
    """
    agency = Agency.objects.filter(slug=agency_slug).first()
    if agency is None:
        raise HttpError(404, "Agency not found.")
    page = (
        LandingPage.objects.filter(agency=agency, slug=landing_slug, active=True)
        .select_related("lead_magnet")
        .first()
    )
    if page is None:
        raise HttpError(404, "Landing page not found.")

    return {
        "id": page.id,
        "title": page.title,
        "blocks_json": page.blocks_json or [],
        "lead_magnet_kind": page.lead_magnet.kind if page.lead_magnet_id and page.lead_magnet else "",
        "lead_magnet_title": page.lead_magnet.title if page.lead_magnet_id and page.lead_magnet else "",
    }


# ---------------------------------------------------------------------------
# POST /lp/{agency_slug}/{landing_slug}/submit  — capture lead
# ---------------------------------------------------------------------------


class SubmitIn(Schema):
    first_name: str = ""
    last_name: str = ""
    email: str = ""
    phone: str = ""
    notes: str = ""
    # Any extra fields the landing-page form collects (budget, timeline, etc.)
    extra: dict = {}


class SubmitOut(Schema):
    ok: bool
    lead_id: int | None
    message: str


@leadgen_public_router.post("/{agency_slug}/{landing_slug}/submit", response=SubmitOut, auth=None)
def submit_landing_page(
    request: HttpRequest,
    agency_slug: str,
    landing_slug: str,
    payload: SubmitIn,
):
    """Capture a visitor submission.

    1. Rate-limit to 20 req / 5 min per IP.
    2. Resolve the landing page + agency.
    3. Find or create a Contact for the submitted email.
    4. Create a real Lead(source=website, stage=new) in the existing pipeline.
    5. Write a LeadCapture record linking page → lead for reporting.
    6. If the page's agency has an active Funnel with trigger=landing_page_submit,
       enrol the contact in it (creates a FunnelRun).

    An email is strongly encouraged but not mandatory — a visitor may submit
    only a phone number.  If neither email nor phone is provided we still
    create a capture record but no Contact or Lead (prevents junk rows).
    """
    if throttle(request, "landing_submit", limit=20, window=300):
        raise HttpError(429, "Too many requests. Please try again shortly.")

    agency = Agency.objects.filter(slug=agency_slug).first()
    if agency is None:
        raise HttpError(404, "Agency not found.")
    page = (
        LandingPage.objects.filter(agency=agency, slug=landing_slug, active=True)
        .select_related("lead_magnet")
        .first()
    )
    if page is None:
        raise HttpError(404, "Landing page not found.")

    email = (payload.email or "").strip().lower()
    phone = (payload.phone or "").strip()
    first_name = (payload.first_name or "").strip()[:80]
    last_name = (payload.last_name or "").strip()[:80]
    notes = (payload.notes or "").strip()

    # Require at least one contact method.
    if not email and not phone:
        # Still persist the capture record for analytics even without a lead.
        LeadCapture.objects.create(
            landing_page=page,
            agency=agency,
            magnet_kind=page.lead_magnet.kind if page.lead_magnet_id and page.lead_magnet else "",
            form_data={"first_name": first_name, "last_name": last_name, "notes": notes, **payload.extra},
            ip=_client_ip(request),
        )
        return {
            "ok": True,
            "lead_id": None,
            "message": "Thank you — we will be in touch.",
        }

    # Find or create Contact.
    contact = None
    if email:
        contact = Contact.objects.filter(agency=agency, email__iexact=email).first()
    if contact is None and phone:
        contact = Contact.objects.filter(agency=agency, phone__iexact=phone).first()

    if contact is None:
        contact = Contact.objects.create(
            agency=agency,
            kind=Contact.Kind.BUYER,
            first_name=first_name,
            last_name=last_name,
            email=email[:254] if email else "",
            phone=phone[:40] if phone else "",
            source=f"Landing page: {page.title}",
            notes=notes or "Created via public landing page.",
        )

    # Create Lead.
    lead_title = f"Landing page enquiry — {page.title}"[:200]
    lead = Lead.objects.create(
        agency=agency,
        contact=contact,
        title=lead_title,
        stage=Stage.NEW,
        source=Source.WEBSITE,
        notes=(
            f"Source: {page.title} (lead-gen landing page)\n"
            + (f"\nVisitor notes: {notes}" if notes else "")
            + (
                "\nExtra fields: " + ", ".join(f"{k}={v}" for k, v in payload.extra.items())
                if payload.extra
                else ""
            )
        ).strip(),
    )

    # Write LeadCapture record.
    form_snapshot = {
        "first_name": first_name,
        "last_name": last_name,
        "email": email,
        "phone": phone,
        "notes": notes,
        **payload.extra,
    }
    LeadCapture.objects.create(
        landing_page=page,
        lead=lead,
        agency=agency,
        magnet_kind=page.lead_magnet.kind if page.lead_magnet_id and page.lead_magnet else "",
        form_data=form_snapshot,
        ip=_client_ip(request),
    )

    # Auto-enrol in matching funnel(s) with trigger=landing_page_submit.
    active_funnels = Funnel.objects.filter(
        agency=agency,
        trigger=Funnel.Trigger.LANDING_SUBMIT,
        active=True,
    )
    for funnel in active_funnels:
        # Idempotent: skip if this contact is already actively enrolled.
        already = FunnelRun.objects.filter(
            funnel=funnel, contact=contact, status=FunnelRun.Status.ACTIVE
        ).exists()
        if not already:
            from django.utils import timezone
            FunnelRun.objects.create(
                funnel=funnel,
                contact=contact,
                agency=agency,
                step_index=-1,
                status=FunnelRun.Status.ACTIVE,
                next_at=timezone.now(),  # Due immediately — advance() picks it up.
            )

    return {
        "ok": True,
        "lead_id": lead.id,
        "message": "Thank you — our team will be in touch shortly.",
    }


def _client_ip(request: HttpRequest) -> str:
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR") or ""
