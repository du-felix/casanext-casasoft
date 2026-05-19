"""Mandates API (A4) — real CRUD, owner-report PDF, owner magic link."""

from __future__ import annotations

from django.core.files.base import ContentFile
from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Router, Schema

from apps.documents.models import Document

from .models import Mandate, OwnerReportToken
from .report import render_owner_report_pdf

router = Router(tags=["mandates"])


class MandateOut(Schema):
    id: int
    kind: str
    status: str
    exclusive: bool
    property_id: int
    property_reference: str
    property_title: str
    owner_contact_id: int | None
    owner_name: str
    commission_rate: float | None
    signed_at: str | None
    expires_at: str | None
    notes: str
    inquiries: int
    viewings: int
    created_at: str


class MandateIn(Schema):
    property_id: int
    owner_contact_id: int | None = None
    kind: str = "sale"
    status: str = "active"
    exclusive: bool = True
    commission_rate: float | None = None
    signed_at: str | None = None
    expires_at: str | None = None
    notes: str = ""


def _serialize(m: Mandate) -> dict:
    from apps.leads.models import Lead
    from apps.viewings.models import Viewing

    return {
        "id": m.id,
        "kind": m.kind,
        "status": m.status,
        "exclusive": m.exclusive,
        "property_id": m.property_id,
        "property_reference": m.property.reference,
        "property_title": m.property.title,
        "owner_contact_id": m.owner_contact_id,
        "owner_name": m.owner_contact.display_name if m.owner_contact else "",
        "commission_rate": float(m.commission_rate) if m.commission_rate is not None else None,
        "signed_at": m.signed_at.isoformat() if m.signed_at else None,
        "expires_at": m.expires_at.isoformat() if m.expires_at else None,
        "notes": m.notes,
        "inquiries": Lead.objects.filter(property_id=m.property_id).count(),
        "viewings": Viewing.objects.filter(property_id=m.property_id).count(),
        "created_at": m.created_at.isoformat(),
    }


def _scoped(request: HttpRequest):
    qs = Mandate.objects.select_related("property", "owner_contact")
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    return qs


@router.get("/", response=list[MandateOut])
def list_mandates(request: HttpRequest, status: str | None = None):
    qs = _scoped(request)
    if status:
        qs = qs.filter(status=status)
    return [_serialize(m) for m in qs]


@router.post("/", response=MandateOut)
def create_mandate(request: HttpRequest, payload: MandateIn):
    m = Mandate.objects.create(agency_id=request.user.agency_id, **payload.dict())
    return _serialize(m)


@router.get("/{mandate_id}", response=MandateOut)
def get_mandate(request: HttpRequest, mandate_id: int):
    return _serialize(get_object_or_404(_scoped(request), pk=mandate_id))


@router.patch("/{mandate_id}", response=MandateOut)
def update_mandate(request: HttpRequest, mandate_id: int, payload: MandateIn):
    m = get_object_or_404(_scoped(request), pk=mandate_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(m, k if k != "property_id" else "property_id", v)
    m.save()
    return _serialize(m)


@router.delete("/{mandate_id}")
def delete_mandate(request: HttpRequest, mandate_id: int):
    get_object_or_404(_scoped(request), pk=mandate_id).delete()
    return {"ok": True}


@router.post("/{mandate_id}/report")
def generate_owner_report(request: HttpRequest, mandate_id: int, language: str = "de"):
    """Render the quarterly owner report PDF and store it as a Document."""
    m = get_object_or_404(_scoped(request), pk=mandate_id)
    pdf = render_owner_report_pdf(m, language=language)
    d = Document(
        agency_id=m.agency_id,
        uploaded_by=request.user if request.user.is_authenticated else None,
        name=f"Owner report — {m.property.title}",
        kind=Document.Kind.OTHER,
        file_size_kb=max(1, len(pdf) // 1024),
        mime_type="application/pdf",
        related_property_id=m.property_id,
        related_contact_id=m.owner_contact_id,
    )
    d.file.save(f"owner-report-{m.property.reference}.pdf", ContentFile(pdf), save=False)
    d.save()
    return {"ok": True, "document_id": d.id, "download_url": f"/api/documents/{d.id}/download"}


@router.post("/{mandate_id}/owner-link")
def mint_owner_link(request: HttpRequest, mandate_id: int):
    """Mint a revocable signed magic link the owner opens without logging in.
    Resolved by the C0 public router at /api/public/owner-report/{token}."""
    from apps.public.tokens import mint

    m = get_object_or_404(_scoped(request), pk=mandate_id)
    tok_row = OwnerReportToken.objects.create(mandate=m)
    token = mint("owner-report", {"t": tok_row.id, "m": m.id})
    return {"ok": True, "token": token, "path": f"/api/public/owner-report/{token}"}


@router.post("/owner-tokens/{token_id}/revoke")
def revoke_owner_link(request: HttpRequest, token_id: int):
    tok = get_object_or_404(
        OwnerReportToken.objects.filter(mandate__agency_id=request.user.agency_id), pk=token_id
    )
    tok.revoked = True
    tok.save(update_fields=["revoked"])
    return {"ok": True}
