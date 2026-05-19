"""Documents API."""

from django.core.files.base import ContentFile
from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import File, Form, Router, Schema
from ninja.errors import HttpError
from ninja.files import UploadedFile
from ninja.pagination import LimitOffsetPagination, paginate

from apps.properties.models import Property

from .expose import render_expose_pdf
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


class GenerateExposeIn(Schema):
    property_id: int
    language: str = "en"
    tone: str = "confident"


class GenerateExposeOut(DocumentOut):
    ai_used: bool
    ai_model: str
    marketing_copy: str


@router.post("/generate-expose", response=GenerateExposeOut)
def generate_expose(request: HttpRequest, payload: GenerateExposeIn):
    """Render a branded A4 exposé PDF for a property and store it as a Document.

    Marketing copy reuses the `apps/ai.draft_expose` logic (same prompt +
    `apps/ai.services.chat`). When no AI credential is configured the property
    description is used instead and `ai_used` is False — the PDF is still real.
    """
    prop = get_object_or_404(
        Property, id=payload.property_id, agency_id=request.user.agency_id
    )

    try:
        pdf_bytes, marketing_copy, ai_used, ai_meta = render_expose_pdf(
            prop, language=payload.language, tone=payload.tone
        )
    except Exception as e:  # noqa: BLE001
        raise HttpError(502, f"PDF generation failed: {type(e).__name__}: {e}") from e

    # Log the AI call for the usage-stats card / audit (mirrors apps/ai/api._log).
    if ai_used and ai_meta:
        from apps.ai.models import AIRequestLog

        AIRequestLog.objects.create(
            agency_id=request.user.agency_id,
            user=request.user if request.user.is_authenticated else None,
            endpoint="generate-expose",
            model=ai_meta.get("model", ""),
            source=ai_meta.get("source", ""),
            prompt_tokens=ai_meta.get("prompt_tokens", 0),
            completion_tokens=ai_meta.get("completion_tokens", 0),
            latency_ms=ai_meta.get("latency_ms", 0),
            ok=True,
        )

    lang = (payload.language or "en").lower()[:2]
    name = f"Exposé — {prop.title} ({lang.upper()}).pdf"
    d = Document(
        agency_id=request.user.agency_id,
        uploaded_by=request.user if request.user.is_authenticated else None,
        name=name,
        kind=Document.Kind.EXPOSE,
        status=Document.Status.DRAFT,
        file_size_kb=max(1, len(pdf_bytes) // 1024),
        mime_type="application/pdf",
        related_property=prop,
        related_contact=prop.owner,
        tags=["ai-generated"] if ai_used else ["generated"],
    )
    slug = "".join(c if c.isalnum() else "-" for c in prop.reference)[:40]
    d.file.save(f"expose-{slug}-{lang}.pdf", ContentFile(pdf_bytes), save=False)
    d.save()

    out = _serialize(d)
    out["ai_used"] = ai_used
    out["ai_model"] = (ai_meta or {}).get("model", "") if ai_meta else ""
    out["marketing_copy"] = marketing_copy
    return out


@router.delete("/{document_id}")
def delete_document(request: HttpRequest, document_id: int):
    d = get_object_or_404(Document, id=document_id, agency_id=request.user.agency_id)
    if d.file:
        d.file.delete(save=False)
    d.delete()
    return {"ok": True}
