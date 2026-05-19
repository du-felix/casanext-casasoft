"""Mandates API — owner agreements + quarterly owner reports.

Endpoints (all session-auth, agency-scoped):
- GET    /                list mandates (status filter)
- GET    /{id}            mandate detail (+ latest report + active owner link)
- POST   /                create a mandate
- PATCH  /{id}            update status / dates / commission
- POST   /{id}/report     generate quarterly PDF, store a real Document
- POST   /{id}/owner-link mint an OwnerReportToken (the magic link)

The public, no-login owner read lives on the C0 PUBLIC router (see this app's
WIRING note) — it resolves an OwnerReportToken by opaque token and returns the
report; the token IS the auth.
"""

from datetime import timedelta

from django.core.files.base import ContentFile
from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError

from apps.contacts.models import Contact
from apps.documents.models import Document
from apps.properties.models import Property

from .models import Mandate, OwnerReportToken
from .reports import build_report_data, render_report_pdf

router = Router(tags=["mandates"])


# ---------- Schemas ----------------------------------------------------------


class MandateOut(Schema):
    id: int
    reference: str
    agency_id: int
    property_id: int
    property_title: str
    property_reference: str
    property_city: str
    owner_contact_id: int
    owner_name: str
    owner_email: str
    signed_at: str | None
    expires_at: str | None
    days_left: int | None
    commission_rate: float | None
    commission_flat: float | None
    commission_label: str
    exclusive: bool
    status: str
    effective_status: str
    notes: str
    latest_report_id: int | None
    latest_report_url: str | None
    owner_link_token: str | None
    owner_link_expires_at: str | None
    created_at: str


class MandateIn(Schema):
    property_id: int
    owner_contact_id: int | None = None
    signed_at: str | None = None
    expires_at: str | None = None
    commission_rate: float | None = None
    commission_flat: float | None = None
    exclusive: bool = True
    status: str = "active"
    notes: str = ""


class MandatePatch(Schema):
    signed_at: str | None = None
    expires_at: str | None = None
    commission_rate: float | None = None
    commission_flat: float | None = None
    exclusive: bool | None = None
    status: str | None = None
    notes: str | None = None


class OwnerLinkOut(Schema):
    token: str
    url: str
    expires_at: str


class ReportOut(Schema):
    document_id: int
    name: str
    file_url: str
    period_start: str
    period_end: str
    inquiries: int
    viewings: int


# ---------- Helpers ----------------------------------------------------------


def _agency_id(request: HttpRequest) -> int:
    aid = request.user.agency_id
    if not aid:
        raise HttpError(400, "Your account is not attached to an agency.")
    return aid


def _latest_report(m: Mandate) -> Document | None:
    return (
        Document.objects.filter(
            agency_id=m.agency_id,
            related_property_id=m.property_id,
            kind=Document.Kind.OTHER,
            tags__contains=["owner-report", f"mandate:{m.id}"],
        )
        .order_by("-created_at")
        .first()
    )


def _active_token(m: Mandate) -> OwnerReportToken | None:
    return (
        m.owner_tokens.filter(revoked=False, expires_at__gt=timezone.now())
        .order_by("-created_at")
        .first()
    )


def _serialize(m: Mandate, request: HttpRequest) -> dict:
    doc = _latest_report(m)
    tok = _active_token(m)
    return {
        "id": m.id,
        "reference": m.reference,
        "agency_id": m.agency_id,
        "property_id": m.property_id,
        "property_title": m.property.title,
        "property_reference": m.property.reference,
        "property_city": m.property.city,
        "owner_contact_id": m.owner_contact_id,
        "owner_name": m.owner_contact.display_name,
        "owner_email": m.owner_contact.email,
        "signed_at": m.signed_at.isoformat() if m.signed_at else None,
        "expires_at": m.expires_at.isoformat() if m.expires_at else None,
        "days_left": m.days_left,
        "commission_rate": float(m.commission_rate) if m.commission_rate is not None else None,
        "commission_flat": float(m.commission_flat) if m.commission_flat is not None else None,
        "commission_label": m.commission_label,
        "exclusive": m.exclusive,
        "status": m.status,
        "effective_status": m.effective_status,
        "notes": m.notes,
        "latest_report_id": doc.id if doc else None,
        "latest_report_url": (doc.file.url if doc and doc.file else None),
        "owner_link_token": tok.token if tok else None,
        "owner_link_expires_at": tok.expires_at.isoformat() if tok else None,
        "created_at": m.created_at.isoformat(),
    }


def _parse_date(s: str | None):
    if not s:
        return None
    from datetime import date

    return date.fromisoformat(s[:10])


# ---------- Endpoints --------------------------------------------------------


@router.get("/", response=list[MandateOut])
def list_mandates(request: HttpRequest, status: str | None = None):
    qs = (
        Mandate.objects.filter(agency_id=_agency_id(request))
        .select_related("property", "owner_contact")
        .prefetch_related("owner_tokens")
    )
    if status and status != "all":
        # Filter on the *effective* status (date-derived) so "expiring" works.
        return [
            _serialize(m, request)
            for m in qs
            if m.effective_status == status
        ]
    return [_serialize(m, request) for m in qs]


@router.get("/{mandate_id}", response=MandateOut)
def get_mandate(request: HttpRequest, mandate_id: int):
    m = get_object_or_404(
        Mandate.objects.select_related("property", "owner_contact"),
        id=mandate_id,
        agency_id=_agency_id(request),
    )
    return _serialize(m, request)


@router.post("/", response=MandateOut)
def create_mandate(request: HttpRequest, payload: MandateIn):
    agency_id = _agency_id(request)
    prop = get_object_or_404(Property, id=payload.property_id, agency_id=agency_id)

    owner_id = payload.owner_contact_id
    if owner_id:
        owner = get_object_or_404(Contact, id=owner_id, agency_id=agency_id)
    elif prop.owner_id:
        # Fall back to the property's existing owner Contact.
        owner = get_object_or_404(Contact, id=prop.owner_id, agency_id=agency_id)
    else:
        raise HttpError(
            422, "owner_contact_id is required (this property has no owner contact set)."
        )

    m = Mandate.objects.create(
        agency_id=agency_id,
        property=prop,
        owner_contact=owner,
        signed_at=_parse_date(payload.signed_at),
        expires_at=_parse_date(payload.expires_at),
        commission_rate=payload.commission_rate,
        commission_flat=payload.commission_flat,
        exclusive=payload.exclusive,
        status=payload.status or Mandate.Status.ACTIVE,
        notes=payload.notes or "",
    )
    return _serialize(m, request)


@router.patch("/{mandate_id}", response=MandateOut)
def update_mandate(request: HttpRequest, mandate_id: int, payload: MandatePatch):
    m = get_object_or_404(Mandate, id=mandate_id, agency_id=_agency_id(request))
    data = payload.dict(exclude_unset=True)
    if "signed_at" in data:
        m.signed_at = _parse_date(data["signed_at"])
    if "expires_at" in data:
        m.expires_at = _parse_date(data["expires_at"])
    for f in ("commission_rate", "commission_flat", "exclusive", "status", "notes"):
        if f in data and data[f] is not None:
            setattr(m, f, data[f])
    m.save()
    return _serialize(m, request)


@router.post("/{mandate_id}/report", response=ReportOut)
def generate_report(request: HttpRequest, mandate_id: int):
    """Generate a quarterly PDF and store it as a real Document."""
    m = get_object_or_404(
        Mandate.objects.select_related("property", "owner_contact", "agency"),
        id=mandate_id,
        agency_id=_agency_id(request),
    )
    data = build_report_data(m)
    pdf_bytes = render_report_pdf(data)

    name = (
        f"Quarterly owner report — {m.property.reference} "
        f"({data.period_start:%Y-%m-%d} to {data.period_end:%Y-%m-%d})"
    )
    doc = Document(
        agency_id=m.agency_id,
        uploaded_by=request.user if request.user.is_authenticated else None,
        name=name,
        kind=Document.Kind.OTHER,
        status=Document.Status.DRAFT,
        mime_type="application/pdf",
        file_size_kb=max(1, len(pdf_bytes) // 1024),
        related_property_id=m.property_id,
        related_contact_id=m.owner_contact_id,
        tags=["owner-report", f"mandate:{m.id}"],
        notes=f"Auto-generated quarterly mandate report for {m.reference}.",
    )
    doc.file.save(
        f"owner-report-{m.id}-{data.period_end:%Y%m%d}.pdf",
        ContentFile(pdf_bytes),
        save=False,
    )
    doc.save()
    return {
        "document_id": doc.id,
        "name": doc.name,
        "file_url": doc.file.url if doc.file else doc.file_url,
        "period_start": data.period_start.isoformat(),
        "period_end": data.period_end.isoformat(),
        "inquiries": data.inquiries,
        "viewings": data.viewings,
    }


@router.post("/{mandate_id}/owner-link", response=OwnerLinkOut)
def mint_owner_link(request: HttpRequest, mandate_id: int, valid_days: int = 7):
    """Mint an opaque OwnerReportToken — the owner magic link.

    Default validity 7 days (matches the UI copy). The returned `url` is the
    public, no-login path served by the C0 public router.
    """
    m = get_object_or_404(Mandate, id=mandate_id, agency_id=_agency_id(request))
    valid_days = max(1, min(valid_days, 90))
    tok = OwnerReportToken.objects.create(
        mandate=m,
        expires_at=timezone.now() + timedelta(days=valid_days),
    )
    return {
        "token": tok.token,
        "url": f"/api/public/owner-report/{tok.token}",
        "expires_at": tok.expires_at.isoformat(),
    }
