"""Communications API — templates, messages, campaigns."""

from django.http import HttpRequest
from ninja import Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

from .models import Campaign, Message, MessageTemplate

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
