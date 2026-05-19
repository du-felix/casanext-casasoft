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
    try:
        from apps.openapi.events import emit
        emit(c.agency_id, "contact.created", {"id": c.id, "email": c.email})
    except Exception:  # noqa: BLE001
        pass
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


class BulkIds(Schema):
    ids: list[int]


class BulkTagIn(BulkIds):
    tag: str


@router.post("/bulk/delete")
def bulk_delete_contacts(request: HttpRequest, payload: BulkIds):
    qs = Contact.objects.filter(pk__in=payload.ids)
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    count = qs.count()
    qs.delete()
    return {"detail": f"Deleted {count} contacts.", "count": count}


@router.post("/bulk/tag")
def bulk_tag_contacts(request: HttpRequest, payload: BulkTagIn):
    qs = Contact.objects.filter(pk__in=payload.ids)
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    count = 0
    for c in qs:
        if payload.tag not in (c.tags or []):
            c.tags = (c.tags or []) + [payload.tag]
            c.save(update_fields=["tags"])
            count += 1
    return {"detail": f"Tagged {count} contacts.", "count": count}


@router.get("/duplicates/check")
def check_duplicates(request: HttpRequest):
    """Find contacts that look like duplicates (same email or same first+last name)."""
    qs = Contact.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    from collections import defaultdict

    by_email: dict[str, list] = defaultdict(list)
    by_name: dict[str, list] = defaultdict(list)
    for c in qs:
        if c.email:
            by_email[c.email.lower()].append(c)
        full = f"{c.first_name} {c.last_name}".strip().lower()
        if full and len(full) > 3:
            by_name[full].append(c)

    groups = []
    for email, group in by_email.items():
        if len(group) > 1:
            groups.append({"reason": "email", "value": email, "ids": [c.id for c in group]})
    for name, group in by_name.items():
        if len(group) > 1 and not any(g["reason"] == "email" and any(c.id in g["ids"] for c in group) for g in groups):
            groups.append({"reason": "name", "value": name, "ids": [c.id for c in group]})

    return {"count": len(groups), "groups": groups}


class MergeIn(Schema):
    primary_id: int
    duplicate_ids: list[int]


@router.post("/merge")
def merge_contacts(request: HttpRequest, payload: MergeIn):
    primary = get_object_or_404(Contact, pk=payload.primary_id)
    duplicates = Contact.objects.filter(pk__in=payload.duplicate_ids).exclude(pk=primary.pk)

    # Move related records to primary
    from apps.contacts.models import ContactActivity, SearchProfile
    from apps.leads.models import Lead
    from apps.viewings.models import Viewing
    from apps.communications.models import Message
    from apps.documents.models import Document

    for d in duplicates:
        SearchProfile.objects.filter(contact=d).update(contact=primary)
        ContactActivity.objects.filter(contact=d).update(contact=primary)
        Lead.objects.filter(contact=d).update(contact=primary)
        Viewing.objects.filter(contact=d).update(contact=primary)
        Message.objects.filter(contact=d).update(contact=primary)
        Document.objects.filter(related_contact=d).update(related_contact=primary)
        # Merge tags
        primary.tags = list(set((primary.tags or []) + (d.tags or [])))
        # Keep non-empty fields from duplicate if primary is empty
        for field in ("phone", "mobile", "street", "city", "zip_code", "birthdate", "notes"):
            if not getattr(primary, field) and getattr(d, field):
                setattr(primary, field, getattr(d, field))
        d.delete()

    primary.save()
    return {"detail": f"Merged {len(payload.duplicate_ids)} contacts into {primary.display_name}.", "id": primary.id}


class SearchProfileIn(Schema):
    title: str
    is_active: bool = True
    property_types: list = []
    offer_type: str = "sale"
    cities: list = []
    min_price: float | None = None
    max_price: float | None = None
    min_rooms: float | None = None
    max_rooms: float | None = None
    min_living_surface: int | None = None
    max_living_surface: int | None = None
    required_features: list = []
    notes: str = ""
    notify_email: bool = True
    notify_in_app: bool = True


@router.post("/{contact_id}/search-profiles", response=SearchProfileOut)
def create_search_profile(request: HttpRequest, contact_id: int, payload: SearchProfileIn):
    c = get_object_or_404(Contact, pk=contact_id)
    sp = SearchProfile.objects.create(contact=c, **payload.dict())
    return _search_profile_dict(sp)


class ActivityIn(Schema):
    kind: str
    title: str
    body: str = ""
    related_property_id: int | None = None
    occurred_at: str | None = None  # ISO string; defaults to now


@router.post("/{contact_id}/activities", response=ActivityOut)
def create_activity(request: HttpRequest, contact_id: int, payload: ActivityIn):
    from django.utils import timezone as tz

    c = get_object_or_404(Contact, pk=contact_id)
    occurred_at = payload.occurred_at or tz.now().isoformat()
    activity = ContactActivity.objects.create(
        contact=c,
        user=request.user,
        kind=payload.kind,
        title=payload.title,
        body=payload.body,
        related_property_id=payload.related_property_id,
        occurred_at=occurred_at,
    )
    return _activity_dict(activity)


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


# ── Tag manager ───────────────────────────────────────────────────────────────


class TagOut(Schema):
    tag: str
    count: int


@router.get("/tags", response=list[TagOut])
def list_tags(request: HttpRequest):
    """Return all distinct tags in use across contacts, with usage counts."""
    from collections import Counter

    qs = Contact.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    counter: Counter = Counter()
    for c in qs.only("tags"):
        for t in c.tags or []:
            if t:
                counter[t] += 1
    return [{"tag": tag, "count": cnt} for tag, cnt in sorted(counter.items())]


class TagRenameIn(Schema):
    old: str
    new: str


@router.post("/tags/rename")
def rename_tag(request: HttpRequest, payload: TagRenameIn):
    """Rename a tag across all contacts."""
    if not payload.old or not payload.new:
        return {"detail": "Both 'old' and 'new' are required.", "count": 0}
    qs = Contact.objects.filter(tags__contains=[payload.old])
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    count = 0
    for c in qs:
        tags = c.tags or []
        c.tags = [payload.new if t == payload.old else t for t in tags]
        c.save(update_fields=["tags"])
        count += 1
    return {"detail": f"Renamed '{payload.old}' → '{payload.new}' on {count} contacts.", "count": count}


class TagMergeIn(Schema):
    sources: list[str]
    target: str


@router.post("/tags/merge")
def merge_tags(request: HttpRequest, payload: TagMergeIn):
    """Merge multiple source tags into a single target tag."""
    if not payload.sources or not payload.target:
        return {"detail": "Both 'sources' and 'target' are required.", "count": 0}
    from django.db.models import Q as DQ

    filters = DQ()
    for s in payload.sources:
        filters |= DQ(tags__contains=[s])

    qs = Contact.objects.filter(filters)
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    count = 0
    for c in qs:
        tags: list = c.tags or []
        new_tags = [payload.target if t in payload.sources else t for t in tags]
        # Deduplicate while preserving order
        seen: set = set()
        deduped = []
        for t in new_tags:
            if t not in seen:
                seen.add(t)
                deduped.append(t)
        c.tags = deduped
        c.save(update_fields=["tags"])
        count += 1
    sources_str = ", ".join(f"'{s}'" for s in payload.sources)
    return {"detail": f"Merged {sources_str} into '{payload.target}' on {count} contacts.", "count": count}


class TagDeleteIn(Schema):
    tag: str


@router.post("/tags/delete")
def delete_tag(request: HttpRequest, payload: TagDeleteIn):
    """Remove a tag from all contacts."""
    if not payload.tag:
        return {"detail": "'tag' is required.", "count": 0}
    qs = Contact.objects.filter(tags__contains=[payload.tag])
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    count = 0
    for c in qs:
        tags = c.tags or []
        c.tags = [t for t in tags if t != payload.tag]
        c.save(update_fields=["tags"])
        count += 1
    return {"detail": f"Removed tag '{payload.tag}' from {count} contacts.", "count": count}
