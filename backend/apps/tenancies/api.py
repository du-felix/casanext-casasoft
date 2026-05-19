"""Tenancies — authenticated CRUD API (agency-scoped).

All endpoints require session auth (mounted in casanext/api.py with
``auth=django_auth``). The public rental-application and portal endpoints
live in ``apps/tenancies/public_api.py``.
"""

from __future__ import annotations

from decimal import Decimal
from typing import Optional

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

from .models import RentalApplication, Tenancy, TenancyPortalToken, TenancyStatus

router = Router(tags=["tenancies"])


# ---------- Schemas -----------------------------------------------------------


class TenancyOut(Schema):
    id: int
    property_id: int
    property_title: str
    property_reference: str
    tenant_contact_id: Optional[int]
    tenant_contact_name: Optional[str]
    start_date: str
    end_date: Optional[str]
    rent: Decimal
    deposit: Optional[Decimal]
    status: str
    is_vacant: bool
    notes: str
    created_at: str
    updated_at: str


class TenancyIn(Schema):
    property_id: int
    tenant_contact_id: Optional[int] = None
    start_date: str  # ISO date YYYY-MM-DD
    end_date: Optional[str] = None
    rent: Decimal
    deposit: Optional[Decimal] = None
    status: str = TenancyStatus.ACTIVE
    notes: str = ""


class TenancyPatch(Schema):
    tenant_contact_id: Optional[int] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    rent: Optional[Decimal] = None
    deposit: Optional[Decimal] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class PortalLinkOut(Schema):
    token: str
    kind: str
    expires_at: str
    portal_url: str


class ApplicationOut(Schema):
    id: int
    first_name: str
    last_name: str
    email: str
    phone: str
    message: str
    move_in_date: Optional[str]
    monthly_income: Optional[Decimal]
    lead_id: Optional[int]
    created_at: str


# ---------- Helpers -----------------------------------------------------------


def _serialize(t: Tenancy) -> dict:
    return {
        "id": t.id,
        "property_id": t.property_id,
        "property_title": t.property.title,
        "property_reference": t.property.reference,
        "tenant_contact_id": t.tenant_contact_id,
        "tenant_contact_name": t.tenant_contact.display_name if t.tenant_contact else None,
        "start_date": t.start_date.isoformat(),
        "end_date": t.end_date.isoformat() if t.end_date else None,
        "rent": t.rent,
        "deposit": t.deposit,
        "status": t.status,
        "is_vacant": t.is_vacant(),
        "notes": t.notes,
        "created_at": t.created_at.isoformat(),
        "updated_at": t.updated_at.isoformat(),
    }


# ---------- Endpoints ---------------------------------------------------------


@router.get("/", response=list[TenancyOut])
@paginate(LimitOffsetPagination)
def list_tenancies(request: HttpRequest, status: Optional[str] = None):
    """List all tenancies for the requesting user's agency."""
    qs = (
        Tenancy.objects.filter(agency_id=request.user.agency_id)
        .select_related("property", "tenant_contact")
        .order_by("-updated_at")
    )
    if status:
        qs = qs.filter(status=status)
    return [_serialize(t) for t in qs]


@router.post("/", response=TenancyOut)
def create_tenancy(request: HttpRequest, payload: TenancyIn):
    """Create a new tenancy record."""
    from apps.properties.models import Property

    prop = get_object_or_404(Property, id=payload.property_id, agency_id=request.user.agency_id)

    tenant_contact = None
    if payload.tenant_contact_id is not None:
        from apps.contacts.models import Contact

        tenant_contact = get_object_or_404(
            Contact, id=payload.tenant_contact_id, agency_id=request.user.agency_id
        )

    t = Tenancy.objects.create(
        agency_id=request.user.agency_id,
        property=prop,
        tenant_contact=tenant_contact,
        start_date=payload.start_date,
        end_date=payload.end_date or None,
        rent=payload.rent,
        deposit=payload.deposit,
        status=payload.status,
        notes=payload.notes,
    )
    return _serialize(t)


@router.get("/{tenancy_id}", response=TenancyOut)
def get_tenancy(request: HttpRequest, tenancy_id: int):
    t = get_object_or_404(
        Tenancy.objects.select_related("property", "tenant_contact"),
        id=tenancy_id,
        agency_id=request.user.agency_id,
    )
    return _serialize(t)


@router.patch("/{tenancy_id}", response=TenancyOut)
def patch_tenancy(request: HttpRequest, tenancy_id: int, payload: TenancyPatch):
    t = get_object_or_404(Tenancy, id=tenancy_id, agency_id=request.user.agency_id)

    if payload.tenant_contact_id is not None:
        from apps.contacts.models import Contact

        t.tenant_contact = get_object_or_404(
            Contact, id=payload.tenant_contact_id, agency_id=request.user.agency_id
        )
    if payload.start_date is not None:
        t.start_date = payload.start_date
    if payload.end_date is not None:
        t.end_date = payload.end_date
    if payload.rent is not None:
        t.rent = payload.rent
    if payload.deposit is not None:
        t.deposit = payload.deposit
    if payload.status is not None:
        t.status = payload.status
    if payload.notes is not None:
        t.notes = payload.notes

    t.save()
    t.refresh_from_db()
    t.property  # force select
    return _serialize(t)


@router.delete("/{tenancy_id}")
def delete_tenancy(request: HttpRequest, tenancy_id: int):
    t = get_object_or_404(Tenancy, id=tenancy_id, agency_id=request.user.agency_id)
    t.delete()
    return {"ok": True}


@router.post("/{tenancy_id}/mint-portal-link", response=PortalLinkOut)
def mint_portal_link(request: HttpRequest, tenancy_id: int, kind: str = "tenant"):
    """Mint a 30-day magic-link for owner or tenant self-service.

    The public ``GET /rent/portal/{token}`` endpoint resolves this token and
    returns the tenancy status without requiring a CRM login.
    """
    if kind not in ("owner", "tenant"):
        from ninja.errors import HttpError

        raise HttpError(422, "kind must be 'owner' or 'tenant'")

    t = get_object_or_404(Tenancy, id=tenancy_id, agency_id=request.user.agency_id)
    pt = TenancyPortalToken.mint(t, kind=kind)

    # Build the public URL — the React app handles /rent/portal/<token>
    # on the public (no-auth) side; we just return the raw token + expiry.
    portal_url = f"/rent/portal/{pt.token}"
    return {
        "token": pt.token,
        "kind": pt.kind,
        "expires_at": pt.expires_at.isoformat(),
        "portal_url": portal_url,
    }


@router.get("/{tenancy_id}/applications", response=list[ApplicationOut])
def list_applications(request: HttpRequest, tenancy_id: int):
    """List rental applications submitted for this tenancy via the public form."""
    t = get_object_or_404(Tenancy, id=tenancy_id, agency_id=request.user.agency_id)
    apps = RentalApplication.objects.filter(tenancy=t).order_by("-created_at")
    return [
        {
            "id": a.id,
            "first_name": a.first_name,
            "last_name": a.last_name,
            "email": a.email,
            "phone": a.phone,
            "message": a.message,
            "move_in_date": a.move_in_date.isoformat() if a.move_in_date else None,
            "monthly_income": a.monthly_income,
            "lead_id": a.lead_id,
            "created_at": a.created_at.isoformat(),
        }
        for a in apps
    ]
