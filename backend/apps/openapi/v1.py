"""Public, versioned `/api/v1` — the third-party integration surface.

This is a SEPARATE `NinjaAPI` instance from the SPA's session API. That
separation is the whole point:

- It is authenticated by `ApiKey` (bearer / X-API-Key), never the session
  cookie. A session user hitting v1 without a key is rejected; an API key
  hitting the SPA `/api/...` routes is rejected. The two surfaces do not
  share auth.
- Ninja auto-generates and serves this instance's own OpenAPI document at
  `/api/v1/openapi.json` with interactive docs at `/api/v1/docs`. That
  schema URL IS the Zapier / Make / custom-connector integration point — a
  connector author imports it and gets typed contacts/properties/leads
  endpoints for free.

Every endpoint is agency-scoped via `request.api_agency_id` (set by the
auth class from the key's agency) and gated by the key's `scopes`. A key
can only ever touch its own agency's data.

Write endpoints emit webhook events via `apps.openapi.events.emit` so the
public read API and the outbound event stream stay consistent.
"""

from __future__ import annotations

from decimal import Decimal

from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import NinjaAPI, Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

from apps.contacts.models import Contact
from apps.leads.models import Lead
from apps.properties.models import Property

from .auth import key_auth, require_scope
from .events import emit

# --- the instance -----------------------------------------------------------

api_v1 = NinjaAPI(
    title="Casanext Open API",
    version="1.0.0",
    urls_namespace="casanext_api_v1",
    description=(
        "Public REST API for third-party integrations (HubSpot, Salesforce, "
        "Dynamics, Zapier, Make, custom). Authenticate with an API key issued "
        "in Settings → Developer, sent as `Authorization: Bearer <key>` or "
        "`X-API-Key: <key>`. All endpoints are agency-scoped and "
        "scope-gated. Subscribe to change events with webhooks."
    ),
    auth=key_auth,
)

contacts_router = Router(tags=["contacts"])
properties_router = Router(tags=["properties"])
leads_router = Router(tags=["leads"])
meta_router = Router(tags=["meta"])


# --- shared schemas ---------------------------------------------------------


class Page(Schema):
    count: int
    items: list


# ---------------------------------------------------------------------------
# Meta
# ---------------------------------------------------------------------------


class WhoAmIOut(Schema):
    agency_id: int
    agency_name: str
    key_name: str
    scopes: list[str]


@meta_router.get("/whoami", response=WhoAmIOut, summary="Identify the calling key")
def whoami(request):
    key = request.auth
    return {
        "agency_id": key.agency_id,
        "agency_name": key.agency.name,
        "key_name": key.name,
        "scopes": key.scopes or [],
    }


# ---------------------------------------------------------------------------
# Contacts
# ---------------------------------------------------------------------------


class ContactOut(Schema):
    id: int
    kind: str
    status: str
    salutation: str
    first_name: str
    last_name: str
    company_name: str
    display_name: str
    email: str
    phone: str
    mobile: str
    street: str
    city: str
    zip_code: str
    country: str
    language: str
    source: str
    tags: list
    created_at: str
    updated_at: str


class ContactWriteIn(Schema):
    kind: str = "prospect"
    salutation: str = ""
    first_name: str = ""
    last_name: str = ""
    company_name: str = ""
    email: str = ""
    phone: str = ""
    mobile: str = ""
    street: str = ""
    city: str = ""
    zip_code: str = ""
    country: str = "CH"
    language: str = "de"
    source: str = "api"
    tags: list = []
    notes: str = ""


def _contact_out(c: Contact) -> dict:
    return {
        "id": c.id,
        "kind": c.kind,
        "status": c.status,
        "salutation": c.salutation,
        "first_name": c.first_name,
        "last_name": c.last_name,
        "company_name": c.company_name,
        "display_name": c.display_name,
        "email": c.email,
        "phone": c.phone,
        "mobile": c.mobile,
        "street": c.street,
        "city": c.city,
        "zip_code": c.zip_code,
        "country": c.country,
        "language": c.language,
        "source": c.source,
        "tags": c.tags or [],
        "created_at": c.created_at.isoformat(),
        "updated_at": c.updated_at.isoformat(),
    }


@contacts_router.get("/", response=list[ContactOut], summary="List contacts")
@paginate(LimitOffsetPagination)
def list_contacts(request, q: str | None = None):
    require_scope(request, "contacts:read")
    qs = Contact.objects.filter(agency_id=request.api_agency_id).order_by("-updated_at")
    if q:
        from django.db.models import Q

        qs = qs.filter(
            Q(first_name__icontains=q)
            | Q(last_name__icontains=q)
            | Q(company_name__icontains=q)
            | Q(email__icontains=q)
        )
    return [_contact_out(c) for c in qs]


@contacts_router.get("/{contact_id}", response=ContactOut, summary="Get a contact")
def get_contact(request, contact_id: int):
    require_scope(request, "contacts:read")
    c = get_object_or_404(
        Contact, pk=contact_id, agency_id=request.api_agency_id
    )
    return _contact_out(c)


@contacts_router.post("/", response={201: ContactOut}, summary="Create a contact")
def create_contact(request, payload: ContactWriteIn):
    require_scope(request, "contacts:write")
    c = Contact.objects.create(
        agency_id=request.api_agency_id, **payload.dict()
    )
    emit(request.api_agency_id, "contact.created", _contact_out(c))
    return 201, _contact_out(c)


@contacts_router.patch(
    "/{contact_id}", response=ContactOut, summary="Update a contact"
)
def update_contact(request, contact_id: int, payload: ContactWriteIn):
    require_scope(request, "contacts:write")
    c = get_object_or_404(
        Contact, pk=contact_id, agency_id=request.api_agency_id
    )
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(c, k, v)
    c.save()
    emit(request.api_agency_id, "contact.updated", _contact_out(c))
    return _contact_out(c)


# ---------------------------------------------------------------------------
# Properties
# ---------------------------------------------------------------------------


class PropertyOut(Schema):
    id: int
    reference: str
    title: str
    property_type: str
    offer_type: str
    status: str
    street: str
    city: str
    zip_code: str
    region: str
    country: str
    price: Decimal | None
    currency: str
    rooms: Decimal | None
    bedrooms: int | None
    bathrooms: int | None
    living_surface: int | None
    description: str
    is_published: bool
    created_at: str
    updated_at: str


class PropertyWriteIn(Schema):
    title: str
    property_type: str
    offer_type: str = "sale"
    status: str = "draft"
    city: str
    zip_code: str
    street: str = ""
    region: str = ""
    country: str = "CH"
    price: Decimal | None = None
    currency: str = "CHF"
    rooms: Decimal | None = None
    bedrooms: int | None = None
    bathrooms: int | None = None
    living_surface: int | None = None
    description: str = ""


def _property_out(p: Property) -> dict:
    return {
        "id": p.id,
        "reference": p.reference,
        "title": p.title,
        "property_type": p.property_type,
        "offer_type": p.offer_type,
        "status": p.status,
        "street": p.street,
        "city": p.city,
        "zip_code": p.zip_code,
        "region": p.region,
        "country": p.country,
        "price": p.price,
        "currency": p.currency,
        "rooms": p.rooms,
        "bedrooms": p.bedrooms,
        "bathrooms": p.bathrooms,
        "living_surface": p.living_surface,
        "description": p.description,
        "is_published": p.is_published,
        "created_at": p.created_at.isoformat(),
        "updated_at": p.updated_at.isoformat(),
    }


@properties_router.get("/", response=list[PropertyOut], summary="List properties")
@paginate(LimitOffsetPagination)
def list_properties(request, status: str | None = None):
    require_scope(request, "properties:read")
    qs = Property.objects.filter(agency_id=request.api_agency_id).order_by(
        "-updated_at"
    )
    if status:
        qs = qs.filter(status=status)
    return [_property_out(p) for p in qs]


@properties_router.get(
    "/{property_id}", response=PropertyOut, summary="Get a property"
)
def get_property(request, property_id: int):
    require_scope(request, "properties:read")
    p = get_object_or_404(
        Property, pk=property_id, agency_id=request.api_agency_id
    )
    return _property_out(p)


@properties_router.post(
    "/", response={201: PropertyOut}, summary="Create a property"
)
def create_property(request, payload: PropertyWriteIn):
    require_scope(request, "properties:write")
    p = Property.objects.create(
        agency_id=request.api_agency_id,
        reference=f"API-{Property.objects.count() + 1001}",
        **payload.dict(),
    )
    return 201, _property_out(p)


@properties_router.patch(
    "/{property_id}", response=PropertyOut, summary="Update a property"
)
def update_property(request, property_id: int, payload: PropertyWriteIn):
    require_scope(request, "properties:write")
    p = get_object_or_404(
        Property, pk=property_id, agency_id=request.api_agency_id
    )
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(p, k, v)
    p.save()
    return _property_out(p)


# ---------------------------------------------------------------------------
# Leads
# ---------------------------------------------------------------------------


class LeadOut(Schema):
    id: int
    title: str
    stage: str
    source: str
    contact_id: int
    contact_name: str
    property_id: int | None
    estimated_value: Decimal | None
    probability: int
    notes: str
    created_at: str
    updated_at: str


class LeadWriteIn(Schema):
    title: str
    contact_id: int
    property_id: int | None = None
    stage: str = "new"
    source: str = "api"
    estimated_value: Decimal | None = None
    probability: int = 10
    notes: str = ""


class LeadStageIn(Schema):
    stage: str


def _lead_out(lead: Lead) -> dict:
    return {
        "id": lead.id,
        "title": lead.title,
        "stage": lead.stage,
        "source": lead.source,
        "contact_id": lead.contact_id,
        "contact_name": lead.contact.display_name if lead.contact else "",
        "property_id": lead.property_id,
        "estimated_value": lead.estimated_value,
        "probability": lead.probability,
        "notes": lead.notes,
        "created_at": lead.created_at.isoformat(),
        "updated_at": lead.updated_at.isoformat(),
    }


@leads_router.get("/", response=list[LeadOut], summary="List leads")
@paginate(LimitOffsetPagination)
def list_leads(request, stage: str | None = None):
    require_scope(request, "leads:read")
    qs = (
        Lead.objects.filter(agency_id=request.api_agency_id)
        .select_related("contact")
        .order_by("-updated_at")
    )
    if stage:
        qs = qs.filter(stage=stage)
    return [_lead_out(lead) for lead in qs]


@leads_router.get("/{lead_id}", response=LeadOut, summary="Get a lead")
def get_lead(request, lead_id: int):
    require_scope(request, "leads:read")
    lead = get_object_or_404(
        Lead.objects.select_related("contact"),
        pk=lead_id,
        agency_id=request.api_agency_id,
    )
    return _lead_out(lead)


@leads_router.post("/", response={201: LeadOut}, summary="Create a lead")
def create_lead(request, payload: LeadWriteIn):
    require_scope(request, "leads:write")
    # contact_id must belong to the same agency — never trust the caller.
    get_object_or_404(
        Contact, pk=payload.contact_id, agency_id=request.api_agency_id
    )
    lead = Lead.objects.create(agency_id=request.api_agency_id, **payload.dict())
    emit(request.api_agency_id, "lead.created", _lead_out(lead))
    return 201, _lead_out(lead)


@leads_router.patch(
    "/{lead_id}/stage", response=LeadOut, summary="Move a lead to a stage"
)
def update_lead_stage(request, lead_id: int, payload: LeadStageIn):
    require_scope(request, "leads:write")
    lead = get_object_or_404(
        Lead, pk=lead_id, agency_id=request.api_agency_id
    )
    old = lead.stage
    lead.stage = payload.stage
    lead.save(update_fields=["stage", "updated_at"])
    out = _lead_out(lead)
    emit(
        request.api_agency_id,
        "lead.stage_changed",
        {"from": old, "to": lead.stage, "lead": out},
    )
    emit(request.api_agency_id, "lead.updated", out)
    return out


# --- mount ------------------------------------------------------------------

api_v1.add_router("/meta", meta_router)
api_v1.add_router("/contacts", contacts_router)
api_v1.add_router("/properties", properties_router)
api_v1.add_router("/leads", leads_router)
