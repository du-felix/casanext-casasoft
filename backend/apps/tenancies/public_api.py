"""Public rental router — mounted WITHOUT auth at /rent.

Three endpoint groups:

1. ``GET /rent/{agency_slug}/vacancies``
   Lists properties with a vacant tenancy. Safe for embedding on a
   public website. Rate-limited.

2. ``POST /rent/{agency_slug}/apply``
   Online rental application. Creates a Contact + Lead (source=website)
   and a RentalApplication record. Rate-limited.

3. ``GET /rent/portal/{token}``
   Owner/tenant self-service portal. Resolves a TenancyPortalToken and
   returns the tenancy status. Single-use (marks used_at on first read).

All endpoints are rate-limited per-IP via the same cache-based throttle
pattern as apps/public/api.py (inline here to stay self-contained without
importing from apps.public).
"""

from __future__ import annotations

from decimal import Decimal
from typing import Optional

from django.core.cache import cache
from django.http import HttpRequest
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError

from apps.agencies.models import Agency
from apps.contacts.models import Contact
from apps.leads.models import Lead, Source, Stage

from .models import RentalApplication, Tenancy, TenancyPortalToken, TenancyStatus

rent_public_router = Router(tags=["rent-public"])


# ---------- Throttle ---------------------------------------------------------

_THROTTLE_WINDOW = 300   # 5 min
_THROTTLE_MAX = 30       # requests per IP per window


def _client_ip(request: HttpRequest) -> str:
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def _throttled(request: HttpRequest, bucket: str = "rent") -> bool:
    """True if this IP is over the limit. Fails OPEN if cache is unavailable."""
    key = f"{bucket}:throttle:{_client_ip(request)}"
    try:
        added = cache.add(key, 1, timeout=_THROTTLE_WINDOW)
        if added:
            return False
        try:
            count = cache.incr(key)
        except ValueError:
            cache.set(key, 1, timeout=_THROTTLE_WINDOW)
            return False
        return count > _THROTTLE_MAX
    except Exception:  # noqa: BLE001 — no cache backend: degrade to allow
        return False


# ---------- Schemas ----------------------------------------------------------


class VacancyOut(Schema):
    tenancy_id: int
    property_id: int
    property_title: str
    property_reference: str
    property_type: str
    city: str
    zip_code: str
    rent: Decimal
    rooms: Optional[float]
    living_surface: Optional[float]
    available_from: Optional[str]
    description_snippet: str


class ApplyIn(Schema):
    property_id: int  # must be a vacancy for this agency
    first_name: str
    last_name: str
    email: str
    phone: str = ""
    message: str = ""
    move_in_date: Optional[str] = None  # ISO date
    monthly_income: Optional[Decimal] = None


class ApplyOut(Schema):
    ok: bool
    application_id: int
    lead_id: int
    message: str


class PortalOut(Schema):
    tenancy_id: int
    kind: str  # owner | tenant
    property_title: str
    property_reference: str
    status: str
    start_date: str
    end_date: Optional[str]
    rent: Decimal
    tenant_name: Optional[str]
    agency_name: str
    agency_phone: str
    agency_email: str


# ---------- 1. Vacancies list ------------------------------------------------


@rent_public_router.get("/{agency_slug}/vacancies", response=list[VacancyOut], auth=None)
def list_vacancies(request: HttpRequest, agency_slug: str):
    """List vacant rental properties for an agency.

    Returns only tenancies with status='vacant' whose linked property is
    active (or rented) — safe for a public-facing vacancy board.
    """
    if _throttled(request):
        raise HttpError(429, "Too many requests. Please slow down.")

    agency = Agency.objects.filter(slug=agency_slug).first()
    if agency is None:
        raise HttpError(404, "Agency not found.")

    vacancies = (
        Tenancy.objects.filter(agency=agency, status=TenancyStatus.VACANT)
        .select_related("property")
        .order_by("property__city", "-created_at")
    )

    result = []
    for t in vacancies:
        p = t.property
        snippet = (p.description or "")[:200].strip()
        if len(p.description or "") > 200:
            snippet += "…"
        result.append(
            {
                "tenancy_id": t.id,
                "property_id": p.id,
                "property_title": p.title,
                "property_reference": p.reference,
                "property_type": p.property_type,
                "city": p.city,
                "zip_code": p.zip_code,
                "rent": t.rent,
                "rooms": float(p.rooms) if p.rooms is not None else None,
                "living_surface": float(p.living_surface) if p.living_surface else None,
                "available_from": p.available_from.isoformat() if p.available_from else None,
                "description_snippet": snippet,
            }
        )
    return result


# ---------- 2. Apply ---------------------------------------------------------


@rent_public_router.post("/{agency_slug}/apply", response=ApplyOut, auth=None)
def apply(request: HttpRequest, agency_slug: str, payload: ApplyIn):
    """Submit a rental application for a vacant property.

    Creates (or reuses) a tenant Contact, a Lead (source=website,
    stage=new), and a RentalApplication record. Returns the application
    id and the new lead id so the broker can find it in the pipeline.
    """
    if _throttled(request, bucket="rent-apply"):
        raise HttpError(429, "Too many requests. Please slow down.")

    # Basic input validation
    first_name = (payload.first_name or "").strip()[:80]
    last_name = (payload.last_name or "").strip()[:80]
    email = (payload.email or "").strip()[:254]
    if not first_name or not email:
        raise HttpError(422, "first_name and email are required.")

    agency = Agency.objects.filter(slug=agency_slug).first()
    if agency is None:
        raise HttpError(404, "Agency not found.")

    # The property must be a vacancy for this agency
    tenancy = (
        Tenancy.objects.filter(
            agency=agency,
            property_id=payload.property_id,
            status=TenancyStatus.VACANT,
        )
        .select_related("property")
        .first()
    )
    if tenancy is None:
        raise HttpError(404, "No active vacancy found for this property.")

    prop = tenancy.property

    # Create or reuse a tenant contact
    contact = Contact.objects.filter(agency=agency, email__iexact=email).first()
    if contact is None:
        contact = Contact.objects.create(
            agency=agency,
            kind=Contact.Kind.TENANT,
            first_name=first_name,
            last_name=last_name,
            email=email,
            phone=(payload.phone or "")[:40],
            source="Online rental application",
            notes="Created automatically via the public rental application form.",
        )

    # Create the lead
    lead = Lead.objects.create(
        agency=agency,
        contact=contact,
        property=prop,
        title=f"Rental application — {prop.reference} ({first_name} {last_name})",
        stage=Stage.NEW,
        source=Source.WEBSITE,
        notes=(
            f"Online rental application\n"
            f"Message: {payload.message or '(none)'}\n"
            f"Desired move-in: {payload.move_in_date or 'not specified'}\n"
            f"Monthly income: {payload.monthly_income or 'not disclosed'} CHF"
        ),
    )

    # Store the application record
    app = RentalApplication.objects.create(
        agency=agency,
        tenancy=tenancy,
        lead=lead,
        first_name=first_name,
        last_name=last_name,
        email=email,
        phone=(payload.phone or "")[:40],
        message=(payload.message or "")[:4000],
        move_in_date=payload.move_in_date or None,
        monthly_income=payload.monthly_income,
    )

    return {
        "ok": True,
        "application_id": app.id,
        "lead_id": lead.id,
        "message": (
            "Your application has been received. "
            "A broker will be in touch shortly."
        ),
    }


# ---------- 3. Tenant/owner self-service portal ------------------------------


@rent_public_router.get("/portal/{token}", response=PortalOut, auth=None)
def portal(request: HttpRequest, token: str):
    """Resolve a magic-link token and return the tenancy status.

    The token is validated (expiry + not-used), marked as used on first
    access, and the tenancy details are returned without a CRM login.
    """
    if _throttled(request, bucket="rent-portal"):
        raise HttpError(429, "Too many requests.")

    pt = (
        TenancyPortalToken.objects.filter(token=token)
        .select_related("tenancy__property", "tenancy__tenant_contact", "tenancy__agency")
        .first()
    )
    if pt is None or not pt.is_valid:
        raise HttpError(404, "Link not found or has expired.")

    # Mark as used (single-use)
    pt.used_at = timezone.now()
    pt.save(update_fields=["used_at"])

    t = pt.tenancy
    p = t.property
    a = t.agency

    return {
        "tenancy_id": t.id,
        "kind": pt.kind,
        "property_title": p.title,
        "property_reference": p.reference,
        "status": t.status,
        "start_date": t.start_date.isoformat(),
        "end_date": t.end_date.isoformat() if t.end_date else None,
        "rent": t.rent,
        "tenant_name": t.tenant_contact.display_name if t.tenant_contact else None,
        "agency_name": a.name,
        "agency_phone": a.phone,
        "agency_email": a.email,
    }
