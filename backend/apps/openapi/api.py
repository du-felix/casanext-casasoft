"""Versioned public API (v1) — API-key authenticated.

Mounted in casanext/urls.py at ``path("api/v1/", v1_api.urls)``.
OpenAPI schema is auto-served by Ninja at ``/api/v1/openapi.json``.

Auth isolation: ALL routes on this NinjaAPI instance use KeyAuth. Session
cookies are never checked here. Conversely, the main session-based NinjaAPI
(casanext/api.py) will always return 401 for requests carrying only an API key
because its routers use django_auth (session + CSRF).
"""

from __future__ import annotations

from decimal import Decimal

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import NinjaAPI, Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

from .auth import KeyAuth
from .models import ApiKey, ConnectorMapping, Webhook

key_auth = KeyAuth()

v1_api = NinjaAPI(
    title="Casanext Open API",
    version="1.0.0",
    description=(
        "Public REST API for Casanext. Authenticate with "
        "``Authorization: Bearer <key>`` or ``X-Api-Key: <key>``. "
        "All resources are scoped to the agency that owns the API key."
    ),
    urls_namespace="v1",
    auth=key_auth,
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _agency(request: HttpRequest):
    """Return the Agency bound to the authenticated API key."""
    return request.auth.agency


def _require_scope(request: HttpRequest, scope: str):
    """Raise 403 if the API key doesn't have *scope*."""
    if scope not in (request.auth.scopes or []):
        raise v1_api.create_response(
            request, {"detail": f"Scope '{scope}' required."}, status=403
        )


# ---------------------------------------------------------------------------
# API key management (used by the Settings → Developer UI via session auth,
# not by the v1 API itself — those endpoints live on the main session API).
# We expose a /me endpoint here so API key holders can introspect their key.
# ---------------------------------------------------------------------------


class ApiKeyOut(Schema):
    id: int
    name: str
    prefix: str
    scopes: list
    last_used_at: str | None
    created_at: str


@v1_api.get("/me", tags=["meta"], summary="Introspect the current API key")
def me(request: HttpRequest) -> ApiKeyOut:
    key: ApiKey = request.auth
    return ApiKeyOut(
        id=key.id,
        name=key.name,
        prefix=key.prefix,
        scopes=key.scopes or [],
        last_used_at=key.last_used_at.isoformat() if key.last_used_at else None,
        created_at=key.created_at.isoformat(),
    )


# ---------------------------------------------------------------------------
# Contacts
# ---------------------------------------------------------------------------

contacts_router = Router(tags=["contacts"])


class ContactOut(Schema):
    id: int
    kind: str
    status: str
    first_name: str
    last_name: str
    company_name: str
    email: str
    phone: str
    city: str
    country: str
    language: str
    tags: list
    created_at: str
    updated_at: str


class ContactIn(Schema):
    kind: str = "prospect"
    first_name: str = ""
    last_name: str = ""
    company_name: str = ""
    email: str = ""
    phone: str = ""
    city: str = ""
    country: str = "CH"
    language: str = "de"
    tags: list = []


class ContactPatch(Schema):
    first_name: str | None = None
    last_name: str | None = None
    email: str | None = None
    phone: str | None = None
    status: str | None = None
    tags: list | None = None


def _contact_out(c) -> ContactOut:
    return ContactOut(
        id=c.id,
        kind=c.kind,
        status=c.status,
        first_name=c.first_name,
        last_name=c.last_name,
        company_name=c.company_name,
        email=c.email,
        phone=c.phone,
        city=c.city,
        country=c.country,
        language=c.language,
        tags=c.tags or [],
        created_at=c.created_at.isoformat(),
        updated_at=c.updated_at.isoformat(),
    )


@contacts_router.get("/", response=list[ContactOut], summary="List contacts")
@paginate(LimitOffsetPagination)
def list_contacts(request: HttpRequest):
    _require_scope(request, "contacts:read")
    from apps.contacts.models import Contact
    return Contact.objects.filter(agency=_agency(request))


@contacts_router.get("/{contact_id}", response=ContactOut, summary="Get contact")
def get_contact(request: HttpRequest, contact_id: int):
    _require_scope(request, "contacts:read")
    from apps.contacts.models import Contact
    contact = get_object_or_404(Contact, id=contact_id, agency=_agency(request))
    return _contact_out(contact)


@contacts_router.post("/", response=ContactOut, summary="Create contact")
def create_contact(request: HttpRequest, payload: ContactIn):
    _require_scope(request, "contacts:write")
    from apps.contacts.models import Contact
    contact = Contact.objects.create(
        agency=_agency(request),
        kind=payload.kind,
        first_name=payload.first_name,
        last_name=payload.last_name,
        company_name=payload.company_name,
        email=payload.email,
        phone=payload.phone,
        city=payload.city,
        country=payload.country,
        language=payload.language,
        tags=payload.tags,
    )
    # Emit webhook
    try:
        from apps.openapi.events import emit
        emit(contact.agency_id, "contact.created", {"id": contact.id, "email": contact.email})
    except Exception:  # noqa: BLE001
        pass
    return _contact_out(contact)


@contacts_router.patch("/{contact_id}", response=ContactOut, summary="Update contact")
def patch_contact(request: HttpRequest, contact_id: int, payload: ContactPatch):
    _require_scope(request, "contacts:write")
    from apps.contacts.models import Contact
    contact = get_object_or_404(Contact, id=contact_id, agency=_agency(request))
    for field, value in payload.dict(exclude_none=True).items():
        setattr(contact, field, value)
    contact.save()
    try:
        from apps.openapi.events import emit
        emit(contact.agency_id, "contact.updated", {"id": contact.id})
    except Exception:  # noqa: BLE001
        pass
    return _contact_out(contact)


v1_api.add_router("/contacts", contacts_router)


# ---------------------------------------------------------------------------
# Properties
# ---------------------------------------------------------------------------

properties_router = Router(tags=["properties"])


class PropertyOut(Schema):
    id: int
    reference: str
    title: str
    status: str
    property_type: str
    offer_type: str
    city: str
    zip_code: str
    country: str
    price: Decimal | None
    living_surface: int | None
    rooms: Decimal | None
    created_at: str
    updated_at: str


class PropertyIn(Schema):
    title: str
    property_type: str
    offer_type: str = "sale"
    city: str
    zip_code: str
    country: str = "CH"
    price: Decimal | None = None
    living_surface: int | None = None
    rooms: Decimal | None = None


class PropertyPatch(Schema):
    title: str | None = None
    status: str | None = None
    price: Decimal | None = None
    living_surface: int | None = None
    rooms: Decimal | None = None


def _property_out(p) -> PropertyOut:
    return PropertyOut(
        id=p.id,
        reference=p.reference,
        title=p.title,
        status=p.status,
        property_type=p.property_type,
        offer_type=p.offer_type,
        city=p.city,
        zip_code=p.zip_code,
        country=p.country,
        price=p.price,
        living_surface=p.living_surface,
        rooms=p.rooms,
        created_at=p.created_at.isoformat(),
        updated_at=p.updated_at.isoformat(),
    )


@properties_router.get("/", response=list[PropertyOut], summary="List properties")
@paginate(LimitOffsetPagination)
def list_properties(request: HttpRequest):
    _require_scope(request, "properties:read")
    from apps.properties.models import Property
    return Property.objects.filter(agency=_agency(request))


@properties_router.get("/{property_id}", response=PropertyOut, summary="Get property")
def get_property(request: HttpRequest, property_id: int):
    _require_scope(request, "properties:read")
    from apps.properties.models import Property
    prop = get_object_or_404(Property, id=property_id, agency=_agency(request))
    return _property_out(prop)


@properties_router.post("/", response=PropertyOut, summary="Create property")
def create_property(request: HttpRequest, payload: PropertyIn):
    _require_scope(request, "properties:write")
    import uuid
    from apps.properties.models import Property
    ref = "EXT-" + uuid.uuid4().hex[:8].upper()
    prop = Property.objects.create(
        agency=_agency(request),
        reference=ref,
        title=payload.title,
        property_type=payload.property_type,
        offer_type=payload.offer_type,
        city=payload.city,
        zip_code=payload.zip_code,
        country=payload.country,
        price=payload.price,
        living_surface=payload.living_surface,
        rooms=payload.rooms,
    )
    return _property_out(prop)


@properties_router.patch("/{property_id}", response=PropertyOut, summary="Update property")
def patch_property(request: HttpRequest, property_id: int, payload: PropertyPatch):
    _require_scope(request, "properties:write")
    from apps.properties.models import Property
    prop = get_object_or_404(Property, id=property_id, agency=_agency(request))
    for field, value in payload.dict(exclude_none=True).items():
        setattr(prop, field, value)
    prop.save()
    return _property_out(prop)


v1_api.add_router("/properties", properties_router)


# ---------------------------------------------------------------------------
# Leads
# ---------------------------------------------------------------------------

leads_router = Router(tags=["leads"])


class LeadOut(Schema):
    id: int
    title: str
    stage: str
    source: str
    contact_id: int
    property_id: int | None
    estimated_value: Decimal | None
    probability: int
    created_at: str
    updated_at: str


class LeadIn(Schema):
    title: str
    contact_id: int
    property_id: int | None = None
    stage: str = "new"
    source: str = "other"
    estimated_value: Decimal | None = None
    probability: int = 10


class LeadPatch(Schema):
    stage: str | None = None
    estimated_value: Decimal | None = None
    probability: int | None = None


def _lead_out(lead) -> LeadOut:
    return LeadOut(
        id=lead.id,
        title=lead.title,
        stage=lead.stage,
        source=lead.source,
        contact_id=lead.contact_id,
        property_id=lead.property_id,
        estimated_value=lead.estimated_value,
        probability=lead.probability,
        created_at=lead.created_at.isoformat(),
        updated_at=lead.updated_at.isoformat(),
    )


@leads_router.get("/", response=list[LeadOut], summary="List leads")
@paginate(LimitOffsetPagination)
def list_leads(request: HttpRequest):
    _require_scope(request, "leads:read")
    from apps.leads.models import Lead
    return Lead.objects.filter(agency=_agency(request))


@leads_router.get("/{lead_id}", response=LeadOut, summary="Get lead")
def get_lead(request: HttpRequest, lead_id: int):
    _require_scope(request, "leads:read")
    from apps.leads.models import Lead
    lead = get_object_or_404(Lead, id=lead_id, agency=_agency(request))
    return _lead_out(lead)


@leads_router.post("/", response=LeadOut, summary="Create lead")
def create_lead(request: HttpRequest, payload: LeadIn):
    _require_scope(request, "leads:write")
    from apps.contacts.models import Contact
    from apps.leads.models import Lead
    contact = get_object_or_404(Contact, id=payload.contact_id, agency=_agency(request))
    lead = Lead.objects.create(
        agency=_agency(request),
        contact=contact,
        property_id=payload.property_id,
        title=payload.title,
        stage=payload.stage,
        source=payload.source,
        estimated_value=payload.estimated_value,
        probability=payload.probability,
    )
    try:
        from apps.openapi.events import emit
        emit(lead.agency_id, "lead.created", {"id": lead.id, "stage": lead.stage})
    except Exception:  # noqa: BLE001
        pass
    return _lead_out(lead)


@leads_router.patch("/{lead_id}", response=LeadOut, summary="Update lead stage / value")
def patch_lead(request: HttpRequest, lead_id: int, payload: LeadPatch):
    _require_scope(request, "leads:write")
    from apps.leads.models import Lead
    lead = get_object_or_404(Lead, id=lead_id, agency=_agency(request))
    old_stage = lead.stage
    for field, value in payload.dict(exclude_none=True).items():
        setattr(lead, field, value)
    lead.save()
    if payload.stage and payload.stage != old_stage:
        try:
            from apps.openapi.events import emit
            emit(lead.agency_id, "lead.stage_changed", {"id": lead.id, "stage": lead.stage})
        except Exception:  # noqa: BLE001
            pass
    return _lead_out(lead)


v1_api.add_router("/leads", leads_router)


# ---------------------------------------------------------------------------
# Webhook management (via API key — agencies can manage their own webhooks)
# ---------------------------------------------------------------------------

webhooks_router = Router(tags=["webhooks"])


class WebhookOut(Schema):
    id: int
    url: str
    events: list
    active: bool
    created_at: str


class WebhookIn(Schema):
    url: str
    events: list
    secret: str = ""


@webhooks_router.get("/", response=list[WebhookOut], summary="List webhooks")
def list_webhooks(request: HttpRequest):
    return [
        WebhookOut(
            id=w.id,
            url=w.url,
            events=w.events or [],
            active=w.active,
            created_at=w.created_at.isoformat(),
        )
        for w in Webhook.objects.filter(agency=_agency(request))
    ]


@webhooks_router.post("/", response=WebhookOut, summary="Create webhook")
def create_webhook_v1(request: HttpRequest, payload: WebhookIn):
    w = Webhook.objects.create(
        agency=_agency(request),
        url=payload.url,
        events=payload.events,
        secret=payload.secret or Webhook.generate_secret(),
        active=True,
    )
    return WebhookOut(
        id=w.id, url=w.url, events=w.events or [], active=w.active,
        created_at=w.created_at.isoformat(),
    )


@webhooks_router.delete("/{webhook_id}", summary="Delete webhook")
def delete_webhook_v1(request: HttpRequest, webhook_id: int):
    wh = get_object_or_404(Webhook, id=webhook_id, agency=_agency(request))
    wh.delete()
    return {"detail": "Deleted"}


v1_api.add_router("/webhooks", webhooks_router)
