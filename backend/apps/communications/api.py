"""Communications API — templates, messages, campaigns, inbox."""

from datetime import timedelta

from django.db.models import Q
from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError
from ninja.pagination import LimitOffsetPagination, paginate

from .ingest import ingest
from .models import Campaign, EmailMessage, Message, MessageTemplate

router = Router(tags=["communications"])


class TemplateOut(Schema):
    id: int
    name: str
    kind: str
    subject: str
    body: str
    language: str
    is_active: bool
    updated_at: str


class MessageOut(Schema):
    id: int
    direction: str
    channel: str
    status: str
    subject: str
    body: str
    to_address: str
    from_address: str
    contact_id: int | None
    related_property_id: int | None
    sent_at: str | None
    created_at: str


class CampaignOut(Schema):
    id: int
    name: str
    status: str
    scheduled_at: str | None
    recipient_count: int
    sent_count: int
    opened_count: int
    updated_at: str


@router.get("/templates", response=list[TemplateOut])
def list_templates(request: HttpRequest):
    qs = MessageTemplate.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    return [
        {
            "id": t.id,
            "name": t.name,
            "kind": t.kind,
            "subject": t.subject,
            "body": t.body,
            "language": t.language,
            "is_active": t.is_active,
            "updated_at": t.updated_at.isoformat(),
        }
        for t in qs
    ]


@router.get("/messages", response=list[MessageOut])
@paginate(LimitOffsetPagination)
def list_messages(request: HttpRequest):
    qs = Message.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    return [
        {
            "id": m.id,
            "direction": m.direction,
            "channel": m.channel,
            "status": m.status,
            "subject": m.subject,
            "body": m.body,
            "to_address": m.to_address,
            "from_address": m.from_address,
            "contact_id": m.contact_id,
            "related_property_id": m.related_property_id,
            "sent_at": m.sent_at.isoformat() if m.sent_at else None,
            "created_at": m.created_at.isoformat(),
        }
        for m in qs
    ]


# ---------- Unified Inbox ---------------------------------------------------


class InboxRow(Schema):
    id: int
    folder: str
    channel: str
    from_name: str
    from_address: str
    subject: str
    preview: str
    intent: str
    ai_summary: str
    portal_source: str
    contact_id: int | None
    contact_name: str
    related_property_id: int | None
    related_property_title: str
    received_at: str
    read: bool
    starred: bool
    replied: bool


class InboxDetail(InboxRow):
    body_text: str
    body_html: str


class ReplyIn(Schema):
    body: str
    subject: str | None = None


def _serialize(m: EmailMessage, detail: bool = False) -> dict:
    base = {
        "id": m.id,
        "folder": m.folder,
        "channel": m.channel,
        "from_name": m.from_name,
        "from_address": m.from_address,
        "subject": m.subject,
        "preview": (m.body_text or "")[:160].replace("\n", " "),
        "intent": m.intent,
        "ai_summary": m.ai_summary,
        "portal_source": m.portal_source,
        "contact_id": m.contact_id,
        "contact_name": m.contact.display_name if m.contact_id and m.contact else "",
        "related_property_id": m.related_property_id,
        "related_property_title": m.related_property.title if m.related_property_id and m.related_property else "",
        "received_at": m.received_at.isoformat(),
        "read": m.read,
        "starred": m.starred,
        "replied": m.replied,
    }
    if detail:
        base["body_text"] = m.body_text
        base["body_html"] = m.body_html
    return base


@router.get("/inbox", response=list[InboxRow])
def list_inbox(
    request: HttpRequest,
    folder: str = "inbox",
    intent: str | None = None,
    starred: bool | None = None,
    q: str | None = None,
    limit: int = 100,
):
    qs = EmailMessage.objects.filter(agency_id=request.user.agency_id, folder=folder).select_related(
        "contact", "related_property"
    )
    if intent:
        qs = qs.filter(intent=intent)
    if starred is not None:
        qs = qs.filter(starred=starred)
    if q:
        qs = qs.filter(
            Q(subject__icontains=q)
            | Q(from_name__icontains=q)
            | Q(from_address__icontains=q)
            | Q(body_text__icontains=q)
        )
    return [_serialize(m) for m in qs[:limit]]


@router.get("/inbox/counts")
def inbox_counts(request: HttpRequest):
    qs = EmailMessage.objects.filter(agency_id=request.user.agency_id)
    return {
        "inbox_unread": qs.filter(folder="inbox", read=False).count(),
        "inbox_total": qs.filter(folder="inbox").count(),
        "starred": qs.filter(starred=True).count(),
        "sent": qs.filter(folder="sent").count(),
        "archived": qs.filter(folder="archived").count(),
    }


class ScanIn(Schema):
    # How far back to mine. Default 1 year for the "live-ish" sync; the deep
    # archive scan (mgmt command) uses 10y.
    since_days: int = 365


class ScanOut(Schema):
    fetched: int
    created: int
    duplicates: int
    contacts_linked: int
    contacts_created: int
    recovered: int
    classified: int
    errors: list[str]


@router.post("/inbox/scan", response=ScanOut)
def scan_inbox(request: HttpRequest, payload: ScanIn = ScanIn()):  # noqa: B008
    """Pull the connected IMAP mailbox, classify + link, and recover dormant
    contacts/leads. Synchronous for the demo (Celery is a later seam).

    Honest: if no IMAP credential is configured this returns errors=[...]
    rather than pretending it scanned anything.
    """
    agency_id = getattr(request.user, "agency_id", None)
    if not agency_id:
        raise HttpError(400, "No agency on the current user.")
    from apps.agencies.models import Agency

    agency = Agency.objects.filter(id=agency_id).first()
    if agency is None:
        raise HttpError(404, "Agency not found.")
    since = timezone.now() - timedelta(days=max(1, payload.since_days))
    result = ingest(agency, since=since, recover=True)
    return result.as_dict()


@router.get("/inbox/{message_id}", response=InboxDetail)
def get_inbox(request: HttpRequest, message_id: int):
    m = get_object_or_404(
        EmailMessage.objects.select_related("contact", "related_property"),
        id=message_id,
        agency_id=request.user.agency_id,
    )
    if not m.read:
        m.read = True
        m.save(update_fields=["read"])
    return _serialize(m, detail=True)


@router.post("/inbox/{message_id}/star")
def toggle_star(request: HttpRequest, message_id: int):
    m = get_object_or_404(EmailMessage, id=message_id, agency_id=request.user.agency_id)
    m.starred = not m.starred
    m.save(update_fields=["starred"])
    return {"starred": m.starred}


@router.post("/inbox/{message_id}/archive")
def archive_message(request: HttpRequest, message_id: int):
    m = get_object_or_404(EmailMessage, id=message_id, agency_id=request.user.agency_id)
    m.folder = "archived"
    m.save(update_fields=["folder"])
    return {"folder": m.folder}


@router.post("/inbox/{message_id}/reply")
def reply_to_message(request: HttpRequest, message_id: int, payload: ReplyIn):
    """Write a Message row representing the reply. Actual SMTP sending is
    gated by an email-integration adapter; until that's wired this stays as
    an in-system record (folder=sent) so the timeline reflects activity."""
    m = get_object_or_404(EmailMessage, id=message_id, agency_id=request.user.agency_id)

    # Persist a Message row (existing sent-messages table) and an EmailMessage
    # row in folder=sent — that's the contract the inbox UI shows.
    Message.objects.create(
        agency_id=request.user.agency_id,
        contact=m.contact,
        related_property=m.related_property,
        direction="outbound",
        channel="email",
        status="draft",  # Real send happens once email adapter is wired.
        subject=payload.subject or f"Re: {m.subject}",
        body=payload.body,
        to_address=m.from_address,
        from_address=request.user.email if request.user.is_authenticated else "",
    )
    EmailMessage.objects.create(
        agency_id=request.user.agency_id,
        folder="sent",
        channel="email",
        contact=m.contact,
        related_property=m.related_property,
        thread_id=m.thread_id,
        from_name=request.user.display_name if hasattr(request.user, "display_name") else "",
        from_address=request.user.email if request.user.is_authenticated else "",
        subject=payload.subject or f"Re: {m.subject}",
        body_text=payload.body,
        received_at=timezone.now(),
        read=True,
    )
    m.replied = True
    m.save(update_fields=["replied"])
    return {"ok": True, "replied": True}


# ---------- Templates CRUD --------------------------------------------------


class TemplateIn(Schema):
    name: str
    kind: str = "email"
    subject: str = ""
    body: str
    language: str = "de"
    is_active: bool = True


@router.post("/templates", response=TemplateOut)
def create_template(request: HttpRequest, payload: TemplateIn):
    tpl = MessageTemplate.objects.create(
        agency_id=request.user.agency_id,
        **payload.dict(),
    )
    return {
        "id": tpl.id,
        "name": tpl.name,
        "kind": tpl.kind,
        "subject": tpl.subject,
        "body": tpl.body,
        "language": tpl.language,
        "is_active": tpl.is_active,
        "updated_at": tpl.updated_at.isoformat(),
    }


@router.patch("/templates/{template_id}", response=TemplateOut)
def update_template(request: HttpRequest, template_id: int, payload: TemplateIn):
    tpl = get_object_or_404(MessageTemplate, id=template_id, agency_id=request.user.agency_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(tpl, k, v)
    tpl.save()
    return {
        "id": tpl.id,
        "name": tpl.name,
        "kind": tpl.kind,
        "subject": tpl.subject,
        "body": tpl.body,
        "language": tpl.language,
        "is_active": tpl.is_active,
        "updated_at": tpl.updated_at.isoformat(),
    }


@router.delete("/templates/{template_id}")
def delete_template(request: HttpRequest, template_id: int):
    tpl = get_object_or_404(MessageTemplate, id=template_id, agency_id=request.user.agency_id)
    tpl.delete()
    return {"ok": True}


@router.get("/campaigns", response=list[CampaignOut])
def list_campaigns(request: HttpRequest):
    qs = Campaign.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    return [
        {
            "id": c.id,
            "name": c.name,
            "status": c.status,
            "scheduled_at": c.scheduled_at.isoformat() if c.scheduled_at else None,
            "recipient_count": c.recipient_count,
            "sent_count": c.sent_count,
            "opened_count": c.opened_count,
            "updated_at": c.updated_at.isoformat(),
        }
        for c in qs
    ]
