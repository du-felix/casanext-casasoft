"""Contacts API."""

from decimal import Decimal

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Query, Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

from .models import Contact, ContactActivity, SearchProfile

router = Router(tags=["contacts"])


class ContactFilters(Schema):
    q: str | None = None
    kind: str | None = None
    status: str | None = None
    owner: int | None = None
    tag: str | None = None


class ContactListOut(Schema):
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
    city: str
    language: str
    source: str
    tags: list
    owner_id: int | None
    updated_at: str


class SearchProfileOut(Schema):
    id: int
    title: str
    is_active: bool
    property_types: list
    offer_type: str
    regions: list
    cities: list
    min_price: Decimal | None
    max_price: Decimal | None
    min_rooms: Decimal | None
    max_rooms: Decimal | None
    min_living_surface: int | None
    max_living_surface: int | None
    required_features: list
    notes: str
    notify_email: bool
    notify_in_app: bool


class ActivityOut(Schema):
    id: int
    kind: str
    title: str
    body: str
    user_id: int | None
    related_property_id: int | None
    occurred_at: str


class ContactDetailOut(Schema):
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
    birthdate: str | None
    language: str
    nationality: str
    source: str
    tags: list
    notes: str
    owner_id: int | None
    gdpr_consent: bool
    gdpr_consent_at: str | None
    newsletter_opt_in: bool
    created_at: str
    updated_at: str
    search_profiles: list[SearchProfileOut]
    recent_activities: list[ActivityOut]


class ContactIn(Schema):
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
    source: str = ""
    tags: list = []
    notes: str = ""


@router.get("/", response=list[ContactListOut])
@paginate(LimitOffsetPagination)
def list_contacts(request: HttpRequest, filters: ContactFilters = Query(...)):  # noqa: B008
    qs = Contact.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    if filters.q:
        from django.db.models import Q

        qs = qs.filter(
            Q(first_name__icontains=filters.q)
            | Q(last_name__icontains=filters.q)
            | Q(company_name__icontains=filters.q)
            | Q(email__icontains=filters.q)
        )
    if filters.kind:
        qs = qs.filter(kind=filters.kind)
    if filters.status:
        qs = qs.filter(status=filters.status)
    if filters.owner:
        qs = qs.filter(owner_id=filters.owner)
    if filters.tag:
        qs = qs.filter(tags__contains=[filters.tag])

    return [_contact_list_dict(c) for c in qs]


@router.get("/{contact_id}", response=ContactDetailOut)
def get_contact(request: HttpRequest, contact_id: int):
    c = get_object_or_404(
        Contact.objects.prefetch_related("search_profiles", "activities"),
        pk=contact_id,
    )
    return _contact_detail_dict(c)


@router.post("/", response=ContactDetailOut)
def create_contact(request: HttpRequest, payload: ContactIn):
    c = Contact.objects.create(
        agency_id=request.user.agency_id,
        owner=request.user,
        **payload.dict(),
    )
    return _contact_detail_dict(c)


@router.patch("/{contact_id}", response=ContactDetailOut)
def update_contact(request: HttpRequest, contact_id: int, payload: ContactIn):
    c = get_object_or_404(Contact, pk=contact_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(c, k, v)
    c.save()
    return _contact_detail_dict(c)


@router.delete("/{contact_id}")
def delete_contact(request: HttpRequest, contact_id: int):
    c = get_object_or_404(Contact, pk=contact_id)
    c.delete()
    return {"detail": "deleted"}


def _contact_list_dict(c: Contact) -> dict:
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
        "city": c.city,
        "language": c.language,
        "source": c.source,
        "tags": c.tags or [],
        "owner_id": c.owner_id,
        "updated_at": c.updated_at.isoformat(),
    }


def _contact_detail_dict(c: Contact) -> dict:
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
        "birthdate": c.birthdate.isoformat() if c.birthdate else None,
        "language": c.language,
        "nationality": c.nationality,
        "source": c.source,
        "tags": c.tags or [],
        "notes": c.notes,
        "owner_id": c.owner_id,
        "gdpr_consent": c.gdpr_consent,
        "gdpr_consent_at": c.gdpr_consent_at.isoformat() if c.gdpr_consent_at else None,
        "newsletter_opt_in": c.newsletter_opt_in,
        "created_at": c.created_at.isoformat(),
        "updated_at": c.updated_at.isoformat(),
        "search_profiles": [_search_profile_dict(sp) for sp in c.search_profiles.all()],
        "recent_activities": [_activity_dict(a) for a in c.activities.all()[:20]],
    }


def _search_profile_dict(sp: SearchProfile) -> dict:
    return {
        "id": sp.id,
        "title": sp.title,
        "is_active": sp.is_active,
        "property_types": sp.property_types or [],
        "offer_type": sp.offer_type,
        "regions": sp.regions or [],
        "cities": sp.cities or [],
        "min_price": sp.min_price,
        "max_price": sp.max_price,
        "min_rooms": sp.min_rooms,
        "max_rooms": sp.max_rooms,
        "min_living_surface": sp.min_living_surface,
        "max_living_surface": sp.max_living_surface,
        "required_features": sp.required_features or [],
        "notes": sp.notes,
        "notify_email": sp.notify_email,
        "notify_in_app": sp.notify_in_app,
    }


def _activity_dict(a: ContactActivity) -> dict:
    return {
        "id": a.id,
        "kind": a.kind,
        "title": a.title,
        "body": a.body,
        "user_id": a.user_id,
        "related_property_id": a.related_property_id,
        "occurred_at": a.occurred_at.isoformat(),
    }
