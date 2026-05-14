"""Documents API."""

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import File, Form, Router, Schema
from ninja.errors import HttpError
from ninja.files import UploadedFile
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


def _serialize(d: Document) -> dict:
    return {
        "id": d.id,
        "name": d.name,
        "kind": d.kind,
        "status": d.status,
        "file_url": d.file.url if d.file else d.file_url,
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


@router.post("/upload", response=DocumentOut)
def upload_document(
    request: HttpRequest,
    file: UploadedFile = File(...),
    name: str = Form(""),
    kind: str = Form("other"),
    related_property_id: int | None = Form(None),
    related_contact_id: int | None = Form(None),
    related_lead_id: int | None = Form(None),
):
    """Multipart upload — stores the file in MEDIA_ROOT/documents/YYYY/MM/."""
    if file.size > 25 * 1024 * 1024:
        raise HttpError(413, "File too large (max 25 MB)")
    d = Document(
        agency_id=request.user.agency_id,
        uploaded_by=request.user if request.user.is_authenticated else None,
        name=name or file.name,
        kind=kind,
        file_size_kb=max(1, file.size // 1024),
        mime_type=file.content_type or "",
        related_property_id=related_property_id,
        related_contact_id=related_contact_id,
        related_lead_id=related_lead_id,
    )
    d.file.save(file.name, file, save=False)
    d.save()
    return _serialize(d)


@router.delete("/{document_id}")
def delete_document(request: HttpRequest, document_id: int):
    d = get_object_or_404(Document, id=document_id, agency_id=request.user.agency_id)
    if d.file:
        d.file.delete(save=False)
    d.delete()
    return {"ok": True}
