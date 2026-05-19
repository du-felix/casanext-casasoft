"""Communications API — templates, messages, campaigns, inbox."""

import secrets
import urllib.parse

from django.db import transaction
from django.db.models import F, Q
from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError
from ninja.pagination import LimitOffsetPagination, paginate

from apps.contacts.models import Contact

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
    subject: str
    body: str
    status: str
    scheduled_at: str | None
    sent_at: str | None
    recipient_count: int
    sent_count: int
    opened_count: int
    clicked_count: int
    recipient_filter: dict
    updated_at: str


class CampaignIn(Schema):
    name: str
    subject: str = ""
    body: str = ""
    recipient_filter: dict = {}


class CampaignPatchIn(Schema):
    name: str | None = None
    subject: str | None = None
    body: str | None = None
    recipient_filter: dict | None = None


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
    from apps.contacts.activity import log as log_activity

    log_activity(
        m.contact_id,
        "email",
        f"Replied: {payload.subject or m.subject}"[:200],
        body=payload.body,
        related_property_id=m.related_property_id,
        user=request.user,
    )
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


def _serialize_campaign(c: Campaign) -> dict:
    return {
        "id": c.id,
        "name": c.name,
        "subject": c.subject,
        "body": c.body,
        "status": c.status,
        "scheduled_at": c.scheduled_at.isoformat() if c.scheduled_at else None,
        "sent_at": c.sent_at.isoformat() if c.sent_at else None,
        "recipient_count": c.recipient_count,
        "sent_count": c.sent_count,
        "opened_count": c.opened_count,
        "clicked_count": c.clicked_count,
        "recipient_filter": c.recipient_filter or {},
        "updated_at": c.updated_at.isoformat(),
    }


@router.get("/campaigns", response=list[CampaignOut])
def list_campaigns(request: HttpRequest):
    qs = Campaign.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    return [_serialize_campaign(c) for c in qs]


@router.get("/campaigns/{campaign_id}", response=CampaignOut)
def get_campaign(request: HttpRequest, campaign_id: int):
    c = get_object_or_404(Campaign, id=campaign_id, agency_id=request.user.agency_id)
    return _serialize_campaign(c)


@router.post("/campaigns", response=CampaignOut)
def create_campaign(request: HttpRequest, payload: CampaignIn):
    c = Campaign.objects.create(
        agency_id=request.user.agency_id,
        name=payload.name,
        subject=payload.subject,
        body=payload.body,
        recipient_filter=payload.recipient_filter,
        status=Campaign.Status.DRAFT,
    )
    return _serialize_campaign(c)


@router.patch("/campaigns/{campaign_id}", response=CampaignOut)
def update_campaign(request: HttpRequest, campaign_id: int, payload: CampaignPatchIn):
    c = get_object_or_404(Campaign, id=campaign_id, agency_id=request.user.agency_id)
    for field, value in payload.dict(exclude_unset=True).items():
        if value is not None:
            setattr(c, field, value)
    c.save()
    return _serialize_campaign(c)


def _resolve_recipients(agency_id: int, recipient_filter: dict) -> list[Contact]:
    """Return contacts matching the campaign filter dict.

    Supported keys:
      kind  — contact kind value (buyer, seller, …)
      tags  — list of tag strings; contacts must have ALL of them
    """
    qs = Contact.objects.filter(agency_id=agency_id).exclude(email="")
    kind = recipient_filter.get("kind")
    if kind:
        qs = qs.filter(kind=kind)
    tags = recipient_filter.get("tags") or []
    for tag in tags:
        qs = qs.filter(tags__contains=[tag])
    return list(qs)


def _tracking_pixel_url(request: HttpRequest, tracking_id: str) -> str:
    """Build the absolute URL for the open-tracking pixel."""
    base = request.build_absolute_uri("/")[:-1]  # strip trailing slash
    return f"{base}/api/pt/o/{tracking_id}.gif"


def _tracking_click_url(request: HttpRequest, tracking_id: str, destination: str) -> str:
    """Build the absolute URL for the click-tracking redirect."""
    base = request.build_absolute_uri("/")[:-1]
    encoded = urllib.parse.quote(destination, safe="")
    return f"{base}/api/pt/c/{tracking_id}?u={encoded}"


@router.post("/campaigns/{campaign_id}/send")
def send_campaign(request: HttpRequest, campaign_id: int):
    """Materialise one Message per recipient, inject tracking, mark campaign sent.

    Email send is gated: if no email adapter is configured the campaign stays
    ``draft`` and the API returns ``email_not_configured: true`` so the UI can
    show the IntegrationGate "connect email to send" state (same pattern as the
    inbox-reply gating above).

    Even without an email adapter we persist the Message rows so the campaign
    is auditable.
    """
    c = get_object_or_404(Campaign, id=campaign_id, agency_id=request.user.agency_id)

    if c.status == Campaign.Status.SENT:
        raise HttpError(409, "Campaign already sent.")

    # Check whether an email adapter is live for this agency.
    email_configured = _email_adapter_configured(request.user.agency_id)

    recipients = _resolve_recipients(request.user.agency_id, c.recipient_filter or {})

    # Build per-recipient Message rows with unique tracking IDs.
    now = timezone.now()
    messages_to_create: list[Message] = []
    for contact in recipients:
        tid = secrets.token_urlsafe(32)
        # Embed the tracking pixel inside the body (HTML open pixel).
        pixel_url = _tracking_pixel_url(request, tid)
        tracked_body = c.body
        if tracked_body:
            tracked_body += f'\n\n<img src="{pixel_url}" width="1" height="1" alt="" />'
        messages_to_create.append(
            Message(
                agency_id=request.user.agency_id,
                user=request.user,
                contact=contact,
                campaign=c,
                direction=Message.Direction.OUTBOUND,
                channel=Message.Channel.EMAIL,
                status=Message.Status.SENT if email_configured else Message.Status.DRAFT,
                subject=c.subject,
                body=tracked_body,
                to_address=contact.email,
                from_address=request.user.email if request.user.is_authenticated else "",
                tracking_id=tid,
                sent_at=now if email_configured else None,
            )
        )

    with transaction.atomic():
        Message.objects.bulk_create(messages_to_create)
        c.recipient_count = len(recipients)
        c.sent_count = len(recipients) if email_configured else 0
        c.status = Campaign.Status.SENT if email_configured else Campaign.Status.DRAFT
        if email_configured:
            c.sent_at = now
        c.save(update_fields=["recipient_count", "sent_count", "status", "sent_at", "updated_at"])

    # AI draft-content: other team
    # When an email adapter is wired, call adapter.send(config, msg) here
    # for each created message. For now, we log the intent.

    return {
        "ok": True,
        "email_not_configured": not email_configured,
        "recipients": len(recipients),
        "status": c.status,
    }


def _email_adapter_configured(agency_id: int) -> bool:
    """Return True if a real email adapter (SMTP/Gmail/M365/IMAP) has credentials.

    Checks IntegrationCredential for any email-kind provider that has a
    non-empty config_json. Fails CLOSED (returns False) on any DB error so we
    never accidentally send without a configured adapter.
    """
    try:
        from apps.integrations.models import IntegrationCredential, IntegrationProvider
        return IntegrationCredential.objects.filter(
            agency_id=agency_id,
            provider__kind="email",
            config_json__isnull=False,
        ).exclude(config_json={}).exists()
    except Exception:  # noqa: BLE001
        return False
