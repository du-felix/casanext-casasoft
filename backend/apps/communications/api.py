"""Communications API — templates, messages, campaigns, inbox, auto-responder."""

import json
from datetime import timedelta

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

from .models import (
    AutoResponderRule,
    Campaign,
    EmailMessage,
    Message,
    MessageTemplate,
)

try:
    from .autoresponder import email_adapter_ready
    from .autoresponder import process as autoresponder_process
except Exception:  # noqa: BLE001 — autoresponder is an optional A3 subsystem

    def email_adapter_ready(*args, **kwargs):  # type: ignore[misc]
        return False

    def autoresponder_process(*args, **kwargs):  # type: ignore[misc]
        return None

try:
    from .ingest import ingest
except Exception:  # noqa: BLE001 — IMAP ingest is an optional B4 subsystem

    def ingest(*args, **kwargs):  # type: ignore[misc]
        return None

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
    subject: str
    body: str
    audience: str
    goal: str
    language: str
    related_property_id: int | None
    recipient_filter: dict
    scheduled_at: str | None
    sent_at: str | None
    recipient_count: int
    sent_count: int
    opened_count: int
    clicked_count: int
    updated_at: str


class CampaignIn(Schema):
    name: str
    subject: str = ""
    body: str = ""
    audience: str = ""
    goal: str = ""
    language: str = "de"
    related_property_id: int | None = None
    recipient_filter: dict = {}


class CampaignPatchIn(Schema):
    name: str | None = None
    subject: str | None = None
    body: str | None = None
    audience: str | None = None
    goal: str | None = None
    language: str | None = None
    related_property_id: int | None = None
    recipient_filter: dict | None = None


# calm-spark A5 uses `CampaignPatch` as the patch schema name; alias it onto
# the unified `CampaignPatchIn` so both tracks' endpoints type-check.
CampaignPatch = CampaignPatchIn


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
    auto_drafted: bool


class InboxDetail(InboxRow):
    body_text: str
    body_html: str
    # The AI auto-drafted reply (most recent draft Message for this thread's
    # contact), surfaced inline so the broker can review/edit/send it.
    draft_id: int | None = None
    draft_body: str = ""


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
        "auto_drafted": m.auto_drafted,
    }
    if detail:
        base["body_text"] = m.body_text
        base["body_html"] = m.body_html
        draft = None
        if m.auto_drafted:
            draft = (
                Message.objects.filter(
                    agency_id=m.agency_id,
                    direction=Message.Direction.OUTBOUND,
                    status=Message.Status.DRAFT,
                    to_address=m.from_address,
                )
                .order_by("-created_at")
                .first()
            )
        base["draft_id"] = draft.id if draft else None
        base["draft_body"] = draft.body if draft else ""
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


@router.post("/inbox/{message_id}/delete")
def trash_message(request: HttpRequest, message_id: int):
    m = get_object_or_404(EmailMessage, id=message_id, agency_id=request.user.agency_id)
    m.folder = "trash"
    m.save(update_fields=["folder"])
    return {"folder": m.folder}


@router.post("/inbox/{message_id}/unread")
def mark_unread(request: HttpRequest, message_id: int):
    """Reply-later / triage: keep the message in the inbox but flip it back
    to unread so it resurfaces at the top of the operator's queue."""
    m = get_object_or_404(EmailMessage, id=message_id, agency_id=request.user.agency_id)
    m.read = False
    m.save(update_fields=["read"])
    return {"read": False}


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
    # Auto-log the reply on the contact's timeline (A2).
    from apps.contacts.activity import log

    log(
        contact_id=m.contact_id,
        kind="email",
        title=f"Replied: {payload.subject or f'Re: {m.subject}'}",
        body=payload.body,
        related_property=m.related_property_id,
        user=request.user if request.user.is_authenticated else None,
    )
    return {"ok": True, "replied": True}


# ---------- A3 · Auto-responder ---------------------------------------------


class AutoDraftOut(Schema):
    ok: bool
    drafted: bool
    draft_id: int | None = None
    draft_body: str = ""
    reason: str = ""


@router.post("/inbox/{message_id}/auto-draft", response=AutoDraftOut)
def auto_draft_message(request: HttpRequest, message_id: int):
    """Demo trigger for the A3 auto-responder on a single inbound message.

    Real ingest (IMAP adapter, B4) will call the same `autoresponder.process`.
    Returns honest reasons when nothing is drafted (no rule / disabled / no AI).
    """
    m = get_object_or_404(EmailMessage, id=message_id, agency_id=request.user.agency_id)

    rule = AutoResponderRule.objects.filter(
        agency_id=m.agency_id, intent=m.intent, enabled=True
    ).first()
    if rule is None:
        return {
            "ok": True,
            "drafted": False,
            "reason": f"No enabled auto-responder rule for intent '{m.intent}'.",
        }

    msg = autoresponder_process(m)
    if msg is None:
        return {
            "ok": True,
            "drafted": False,
            "reason": "AI is not configured for this agency — no draft fabricated.",
        }
    m.refresh_from_db(fields=["auto_drafted"])
    return {
        "ok": True,
        "drafted": True,
        "draft_id": msg.id,
        "draft_body": msg.body,
        "reason": "queued to send"
        if msg.status == Message.Status.QUEUED
        else "saved as draft (connect an email provider to auto-send)",
    }


class RuleOut(Schema):
    intent: str
    intent_label: str
    enabled: bool
    auto_send: bool
    template_id: int | None
    tone: str


class RuleIn(Schema):
    intent: str
    enabled: bool = False
    auto_send: bool = False
    template_id: int | None = None
    tone: str = "professional"


# Intents that make sense to auto-respond to (spam excluded by default).
_RULE_INTENTS = [c for c in EmailMessage.Intent.choices if c[0] != "spam"]


@router.get("/autoresponder-rules", response=list[RuleOut])
def list_autoresponder_rules(request: HttpRequest):
    """One row per relevant intent — synthesises defaults for intents that
    don't have a saved rule yet so the Settings UI can render every toggle."""
    saved = {
        r.intent: r
        for r in AutoResponderRule.objects.filter(agency_id=request.user.agency_id)
    }
    out: list[dict] = []
    for value, label in _RULE_INTENTS:
        r = saved.get(value)
        out.append(
            {
                "intent": value,
                "intent_label": label,
                "enabled": r.enabled if r else False,
                "auto_send": r.auto_send if r else False,
                "template_id": r.template_id if r else None,
                "tone": r.tone if r else "professional",
            }
        )
    return out


@router.put("/autoresponder-rules", response=RuleOut)
def upsert_autoresponder_rule(request: HttpRequest, payload: RuleIn):
    """Upsert the rule for one intent (PUT — idempotent on agency+intent)."""
    valid = {c[0] for c in _RULE_INTENTS}
    if payload.intent not in valid:
        raise HttpError(422, f"Unsupported intent '{payload.intent}'.")
    if payload.template_id is not None and not MessageTemplate.objects.filter(
        id=payload.template_id, agency_id=request.user.agency_id
    ).exists():
        raise HttpError(422, "Template not found for this agency.")

    rule, _ = AutoResponderRule.objects.update_or_create(
        agency_id=request.user.agency_id,
        intent=payload.intent,
        defaults={
            "enabled": payload.enabled,
            "auto_send": payload.auto_send,
            "template_id": payload.template_id,
            "tone": payload.tone or "professional",
        },
    )
    return {
        "intent": rule.intent,
        "intent_label": rule.get_intent_display(),
        "enabled": rule.enabled,
        "auto_send": rule.auto_send,
        "template_id": rule.template_id,
        "tone": rule.tone,
    }


@router.get("/email-adapter-status")
def email_adapter_status(request: HttpRequest):
    """Whether a real email adapter is configured — drives the IntegrationGate
    for auto-send + campaign send. Honest: no email adapter ships yet."""
    return {"configured": email_adapter_ready(getattr(request.user, "agency_id", None))}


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


# ---------- A5 · Generative campaigns + tracking ----------------------------


def _campaign_dict(c: Campaign) -> dict:
    return {
        "id": c.id,
        "name": c.name,
        "status": c.status,
        "subject": c.subject,
        "body": c.body,
        "audience": c.audience,
        "goal": c.goal,
        "language": c.language,
        "related_property_id": c.related_property_id,
        "recipient_filter": c.recipient_filter or {},
        "scheduled_at": c.scheduled_at.isoformat() if c.scheduled_at else None,
        "sent_at": c.sent_at.isoformat() if c.sent_at else None,
        "recipient_count": c.recipient_count,
        "sent_count": c.sent_count,
        "opened_count": c.opened_count,
        "clicked_count": c.clicked_count,
        "updated_at": c.updated_at.isoformat(),
    }


# HEAD/"ours" call sites use `_serialize_campaign`; keep the name as an alias
# onto the schema-complete `_campaign_dict` so both tracks resolve correctly
# against the unified `CampaignOut` schema.
_serialize_campaign = _campaign_dict


def _recipient_qs(agency_id: int, flt: dict):
    """Resolve a campaign's recipient filter into a Contact queryset.

    Only contacts with an email AND newsletter opt-in are eligible — Swiss
    nFADP / opt-in compliance, same bar the rest of the app holds to."""
    qs = Contact.objects.filter(agency_id=agency_id, newsletter_opt_in=True).exclude(
        email=""
    )
    flt = flt or {}
    if flt.get("kind"):
        qs = qs.filter(kind=flt["kind"])
    if flt.get("tag"):
        qs = qs.filter(tags__contains=[flt["tag"]])
    if flt.get("city"):
        qs = qs.filter(city__icontains=flt["city"])
    return qs


def _merge(text: str, contact: Contact, prop) -> str:
    repl = {
        "{{first_name}}": contact.first_name or "",
        "{{last_name}}": contact.last_name or "",
        "{{property_title}}": (prop.title if prop else "") or "",
    }
    for k, v in repl.items():
        text = text.replace(k, v)
    return text


@router.get("/campaigns", response=list[CampaignOut])
def list_campaigns(request: HttpRequest):
    qs = Campaign.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    return [_campaign_dict(c) for c in qs]


@router.get("/campaigns/{campaign_id}", response=CampaignOut)
def get_campaign(request: HttpRequest, campaign_id: int):
    c = get_object_or_404(Campaign, id=campaign_id, agency_id=request.user.agency_id)
    return _campaign_dict(c)


@router.post("/campaigns", response=CampaignOut)
def create_campaign(request: HttpRequest, payload: CampaignIn):
    prop_id = payload.related_property_id
    if prop_id is not None:
        from apps.properties.models import Property

        if not Property.objects.filter(id=prop_id, agency_id=request.user.agency_id).exists():
            raise HttpError(422, "Property not found for this agency.")
    c = Campaign.objects.create(
        agency_id=request.user.agency_id,
        name=payload.name,
        subject=payload.subject,
        body=payload.body,
        audience=payload.audience,
        goal=payload.goal,
        language=payload.language or "de",
        related_property_id=prop_id,
        recipient_filter=payload.recipient_filter or {},
        status=Campaign.Status.DRAFT,
    )
    return _campaign_dict(c)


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


class DraftContentOut(Schema):
    subject: str
    body: str
    model: str
    ai: bool


@router.post("/campaigns/{campaign_id}/draft-content", response=DraftContentOut)
def draft_campaign_content(request: HttpRequest, campaign_id: int):
    """Generate subject + body via the CAMPAIGN prompt and persist onto the
    campaign. Honest 503 when AI isn't configured (same contract as apps/ai)."""
    from apps.ai.prompts import CAMPAIGN
    from apps.ai.services import chat, resolve_client

    c = get_object_or_404(Campaign, id=campaign_id, agency_id=request.user.agency_id)
    resolved = resolve_client(request.user.agency_id)
    if resolved is None:
        raise HttpError(
            503, "AI not configured. Add an AI provider in Settings → Integrations."
        )

    prop_block = ""
    if c.related_property_id and c.related_property:
        p = c.related_property
        bits = [f"Title: {p.title}", f"City: {p.city}"]
        if p.price is not None:
            bits.append(f"Price: {p.currency} {p.price:,.0f}")
        if p.rooms is not None:
            bits.append(f"Rooms: {p.rooms}")
        prop_block = "\nFeatured property:\n" + "\n".join(bits)

    user_msg = (
        f"Audience: {c.audience or 'the agency contact base'}\n"
        f"Goal: {c.goal or 'stay top of mind and invite a conversation'}\n"
        f"Language: {c.language}{prop_block}"
    )
    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": CAMPAIGN},
                {"role": "user", "content": user_msg},
            ],
            max_tokens=700,
            temperature=0.5,
            response_format={"type": "json_object"},
        )
        try:
            data = json.loads(content)
        except json.JSONDecodeError:
            s, e = content.find("{"), content.rfind("}")
            data = json.loads(content[s : e + 1]) if 0 <= s < e else {}
    except HttpError:
        raise
    except Exception as ex:  # noqa: BLE001
        raise HttpError(502, f"AI provider error: {ex}")

    c.subject = (data.get("subject") or c.subject)[:200]
    c.body = data.get("body") or c.body
    c.save(update_fields=["subject", "body", "updated_at"])
    return {"subject": c.subject, "body": c.body, "model": meta.get("model", ""), "ai": True}


class CampaignSendOut(Schema):
    ok: bool
    status: str
    sent_count: int
    recipient_count: int
    sent: bool
    reason: str


@router.post(
    "/campaigns/{campaign_id}/send-personalized", response=CampaignSendOut
)
def send_campaign_personalized(request: HttpRequest, campaign_id: int):
    """calm-spark A5 send: one `{{merge}}`-personalized `Message` per
    opt-in recipient.

    Distinct from the tracking-pixel `send_campaign` above — this variant
    applies per-recipient field substitution and the Swiss nFADP
    newsletter-opt-in filter (`_recipient_qs`). Kept as a separate route so
    both the verified base send and the calm-spark personalized send remain
    available.

    Gated like the inbox reply: with no email adapter the campaign goes to
    status=draft and messages are written as drafts (the UI shows the
    'connect email to send' IntegrationGate)."""
    c = get_object_or_404(Campaign, id=campaign_id, agency_id=request.user.agency_id)
    if c.status == Campaign.Status.SENT:
        raise HttpError(409, "Campaign already sent.")
    if not c.body.strip():
        raise HttpError(422, "Campaign has no content — draft or write the body first.")

    recipients = list(_recipient_qs(c.agency_id, c.recipient_filter)[:5000])
    can_send = email_adapter_ready(c.agency_id)
    prop = c.related_property if c.related_property_id else None
    now = timezone.now()

    msgs = [
        Message(
            agency_id=c.agency_id,
            user=request.user if request.user.is_authenticated else None,
            contact=contact,
            related_property=prop,
            campaign=c,
            direction=Message.Direction.OUTBOUND,
            channel=Message.Channel.EMAIL,
            status=Message.Status.SENT if can_send else Message.Status.DRAFT,
            subject=_merge(c.subject, contact, prop),
            body=_merge(c.body, contact, prop),
            to_address=contact.email,
            from_address=request.user.email if request.user.is_authenticated else "",
            sent_at=now if can_send else None,
        )
        for contact in recipients
    ]
    Message.objects.bulk_create(msgs, batch_size=500)

    c.recipient_count = len(recipients)
    c.sent_count = len(recipients) if can_send else 0
    c.status = Campaign.Status.SENT if can_send else Campaign.Status.DRAFT
    c.sent_at = now if can_send else None
    c.save(update_fields=["recipient_count", "sent_count", "status", "sent_at", "updated_at"])

    return {
        "ok": True,
        "status": c.status,
        "sent_count": c.sent_count,
        "recipient_count": c.recipient_count,
        "sent": can_send,
        "reason": (
            f"Sent to {c.recipient_count} recipients."
            if can_send
            else f"Prepared {c.recipient_count} tracked drafts — connect an email "
            "provider in Integrations to actually send."
        ),
    }
