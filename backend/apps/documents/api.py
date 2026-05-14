"""Documents API."""

from django.http import HttpRequest
from ninja import Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

from .models import Document

router = Router(tags=["documents"])


class DocumentOut(Schema):
    id: int
    name: str
    kind: str
    status: str
    file_url: str
    file_size_kb: int
    mime_type: str
    related_property_id: int | None
    related_contact_id: int | None
    related_lead_id: int | None
    tags: list
    expires_at: str | None
    signed_at: str | None
    created_at: str
    updated_at: str


@router.get("/", response=list[DocumentOut])
@paginate(LimitOffsetPagination)
def list_documents(request: HttpRequest, kind: str | None = None):
    qs = Document.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    if kind:
        qs = qs.filter(kind=kind)
    return [
        {
            "id": d.id,
            "name": d.name,
            "kind": d.kind,
            "status": d.status,
            "file_url": d.file_url,
            "file_size_kb": d.file_size_kb,
            "mime_type": d.mime_type,
            "related_property_id": d.related_property_id,
            "related_contact_id": d.related_contact_id,
            "related_lead_id": d.related_lead_id,
            "tags": d.tags or [],
            "expires_at": d.expires_at.isoformat() if d.expires_at else None,
            "signed_at": d.signed_at.isoformat() if d.signed_at else None,
            "created_at": d.created_at.isoformat(),
            "updated_at": d.updated_at.isoformat(),
        }
        for d in qs
    ]
