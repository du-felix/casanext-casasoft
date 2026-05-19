"""Properties API — list, detail, create, update, media."""

from decimal import Decimal

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Query, Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

from .models import PortalPublication, Property, PropertyMedia, PropertyNote

router = Router(tags=["properties"])


class PropertyFilters(Schema):
    q: str | None = None
    status: str | None = None
    offer_type: str | None = None
    property_type: str | None = None
    city: str | None = None
    min_price: float | None = None
    max_price: float | None = None
    min_rooms: float | None = None
    assigned_agent: int | None = None


class MediaOut(Schema):
    id: int
    kind: str
    url: str
    title: str
    sort_order: int
    is_primary: bool


class PublicationOut(Schema):
    id: int
    portal: str
    status: str
    external_url: str
    last_synced_at: str | None
    error_message: str


class PropertyListOut(Schema):
    id: int
    reference: str
    title: str
    property_type: str
    offer_type: str
    status: str
    city: str
    zip_code: str
    price: Decimal | None
    currency: str
    rooms: Decimal | None
    living_surface: int | None
    is_published: bool
    primary_image: str | None
    assigned_agent_id: int | None
    updated_at: str


class PropertyDetailOut(Schema):
    id: int
    reference: str
    title: str
    title_translations: dict
    description: str
    description_translations: dict
    property_type: str
    offer_type: str
    status: str
    street: str
    street_number: str
    city: str
    zip_code: str
    region: str
    country: str
    latitude: Decimal | None
    longitude: Decimal | None
    address_hidden: bool
    price: Decimal | None
    currency: str
    price_on_request: bool
    extra_costs: Decimal | None
    deposit: Decimal | None
    rooms: Decimal | None
    bedrooms: int | None
    bathrooms: int | None
    living_surface: int | None
    floor_surface: int | None
    plot_surface: int | None
    volume: int | None
    floor: int | None
    floors_total: int | None
    year_built: int | None
    year_renovated: int | None
    has_balcony: bool
    has_terrace: bool
    has_garden: bool
    has_garage: bool
    parking_spaces: int
    has_elevator: bool
    has_basement: bool
    is_furnished: bool
    pets_allowed: bool
    wheelchair_accessible: bool
    energy_certificate: str
    heating_type: str
    available_from: str | None
    owner_id: int | None
    assigned_agent_id: int | None
    is_published: bool
    published_at: str | None
    created_at: str
    updated_at: str
    project_id: int | None
    poi_json: dict
    youtube_url: str
    tour_3d_url: str
    matterport_url: str
    media: list[MediaOut]
    publications: list[PublicationOut]


class PropertyIn(Schema):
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
    project_id: int | None = None
    youtube_url: str = ""
    tour_3d_url: str = ""
    matterport_url: str = ""


class NoteIn(Schema):
    body: str
    color: str = "yellow"


class NoteOut(Schema):
    id: int
    body: str
    color: str
    author_id: int | None
    author_name: str | None
    created_at: str
    updated_at: str


@router.get("/", response=list[PropertyListOut])
@paginate(LimitOffsetPagination)
def list_properties(request: HttpRequest, filters: PropertyFilters = Query(...)):  # noqa: B008
    qs = Property.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    if filters.q:
        qs = qs.filter(title__icontains=filters.q)
    if filters.status:
        qs = qs.filter(status=filters.status)
    if filters.offer_type:
        qs = qs.filter(offer_type=filters.offer_type)
    if filters.property_type:
        qs = qs.filter(property_type=filters.property_type)
    if filters.city:
        qs = qs.filter(city__iexact=filters.city)
    if filters.min_price is not None:
        qs = qs.filter(price__gte=filters.min_price)
    if filters.max_price is not None:
        qs = qs.filter(price__lte=filters.max_price)
    if filters.min_rooms is not None:
        qs = qs.filter(rooms__gte=filters.min_rooms)
    if filters.assigned_agent:
        qs = qs.filter(assigned_agent_id=filters.assigned_agent)

    qs = qs.prefetch_related("media").select_related("assigned_agent")
    return [_property_list_dict(p) for p in qs]


@router.get("/{property_id}", response=PropertyDetailOut)
def get_property(request: HttpRequest, property_id: int):
    p = get_object_or_404(
        Property.objects.prefetch_related("media", "publications"),
        pk=property_id,
    )
    return _property_detail_dict(p)


@router.post("/", response=PropertyDetailOut)
def create_property(request: HttpRequest, payload: PropertyIn):
    p = Property.objects.create(
        agency_id=request.user.agency_id,
        reference=f"P-{Property.objects.count() + 1001}",
        assigned_agent=request.user,
        **payload.dict(),
    )
    return _property_detail_dict(p)


@router.patch("/{property_id}", response=PropertyDetailOut)
def update_property(request: HttpRequest, property_id: int, payload: PropertyIn):
    p = get_object_or_404(Property, pk=property_id)
    data = payload.dict(exclude_unset=True)
    # project_id is set as FK directly
    for k, v in data.items():
        setattr(p, k, v)
    p.save()
    # Refresh POI if coordinates are present and poi_json is empty
    if p.latitude is not None and p.longitude is not None and not p.poi_json:
        try:
            from .poi import fetch_poi
            p.poi_json = fetch_poi(p.latitude, p.longitude)
            p.save(update_fields=["poi_json"])
        except Exception:
            pass
    return _property_detail_dict(p)


@router.delete("/{property_id}")
def delete_property(request: HttpRequest, property_id: int):
    p = get_object_or_404(Property, pk=property_id)
    p.delete()
    return {"detail": "deleted"}


class BulkIds(Schema):
    ids: list[int]


class BulkStatus(BulkIds):
    status: str


class BulkTag(BulkIds):
    tag: str


@router.post("/bulk/delete")
def bulk_delete_properties(request: HttpRequest, payload: BulkIds):
    qs = Property.objects.filter(pk__in=payload.ids)
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    count = qs.count()
    qs.delete()
    return {"detail": f"Deleted {count} properties.", "count": count}


@router.post("/bulk/status")
def bulk_status_properties(request: HttpRequest, payload: BulkStatus):
    qs = Property.objects.filter(pk__in=payload.ids)
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    count = qs.update(status=payload.status)
    return {"detail": f"Updated {count} properties to {payload.status}.", "count": count}


@router.post("/{property_id}/duplicate", response=PropertyDetailOut)
def duplicate_property(request: HttpRequest, property_id: int):
    p = get_object_or_404(Property, pk=property_id)
    media = list(p.media.all())
    p.pk = None
    p.reference = f"{p.reference}-COPY"
    p.title = f"{p.title} (Copy)"
    p.status = "draft"
    p.is_published = False
    p.published_at = None
    p.save()
    # Clone media
    from .models import PropertyMedia

    for m in media:
        PropertyMedia.objects.create(
            property=p,
            kind=m.kind,
            url=m.url,
            title=m.title,
            sort_order=m.sort_order,
            is_primary=m.is_primary,
        )
    return _property_detail_dict(p)


def _property_list_dict(p: Property) -> dict:
    primary_media = next((m for m in p.media.all() if m.is_primary), None) or (
        p.media.all()[0] if p.media.all() else None
    )
    return {
        "id": p.id,
        "reference": p.reference,
        "title": p.title,
        "property_type": p.property_type,
        "offer_type": p.offer_type,
        "status": p.status,
        "city": p.city,
        "zip_code": p.zip_code,
        "price": p.price,
        "currency": p.currency,
        "rooms": p.rooms,
        "living_surface": p.living_surface,
        "is_published": p.is_published,
        "primary_image": primary_media.url if primary_media else None,
        "assigned_agent_id": p.assigned_agent_id,
        "updated_at": p.updated_at.isoformat(),
    }


def _property_detail_dict(p: Property) -> dict:
    return {
        "id": p.id,
        "reference": p.reference,
        "title": p.title,
        "title_translations": p.title_translations or {},
        "description": p.description,
        "description_translations": p.description_translations or {},
        "property_type": p.property_type,
        "offer_type": p.offer_type,
        "status": p.status,
        "street": p.street,
        "street_number": p.street_number,
        "city": p.city,
        "zip_code": p.zip_code,
        "region": p.region,
        "country": p.country,
        "latitude": p.latitude,
        "longitude": p.longitude,
        "address_hidden": p.address_hidden,
        "price": p.price,
        "currency": p.currency,
        "price_on_request": p.price_on_request,
        "extra_costs": p.extra_costs,
        "deposit": p.deposit,
        "rooms": p.rooms,
        "bedrooms": p.bedrooms,
        "bathrooms": p.bathrooms,
        "living_surface": p.living_surface,
        "floor_surface": p.floor_surface,
        "plot_surface": p.plot_surface,
        "volume": p.volume,
        "floor": p.floor,
        "floors_total": p.floors_total,
        "year_built": p.year_built,
        "year_renovated": p.year_renovated,
        "has_balcony": p.has_balcony,
        "has_terrace": p.has_terrace,
        "has_garden": p.has_garden,
        "has_garage": p.has_garage,
        "parking_spaces": p.parking_spaces,
        "has_elevator": p.has_elevator,
        "has_basement": p.has_basement,
        "is_furnished": p.is_furnished,
        "pets_allowed": p.pets_allowed,
        "wheelchair_accessible": p.wheelchair_accessible,
        "energy_certificate": p.energy_certificate,
        "heating_type": p.heating_type,
        "available_from": p.available_from.isoformat() if p.available_from else None,
        "owner_id": p.owner_id,
        "assigned_agent_id": p.assigned_agent_id,
        "is_published": p.is_published,
        "published_at": p.published_at.isoformat() if p.published_at else None,
        "created_at": p.created_at.isoformat(),
        "updated_at": p.updated_at.isoformat(),
        "project_id": p.project_id,
        "poi_json": p.poi_json or {},
        "youtube_url": p.youtube_url or "",
        "tour_3d_url": p.tour_3d_url or "",
        "matterport_url": p.matterport_url or "",
        "media": [
            {
                "id": m.id,
                "kind": m.kind,
                "url": m.url,
                "title": m.title,
                "sort_order": m.sort_order,
                "is_primary": m.is_primary,
            }
            for m in p.media.all()
        ],
        "publications": [
            {
                "id": pub.id,
                "portal": pub.portal,
                "status": pub.status,
                "external_url": pub.external_url,
                "last_synced_at": pub.last_synced_at.isoformat() if pub.last_synced_at else None,
                "error_message": pub.error_message,
            }
            for pub in p.publications.all()
        ],
    }


# ── PropertyNote CRUD ──────────────────────────────────────────────────────────

def _note_dict(n: PropertyNote) -> dict:
    return {
        "id": n.id,
        "body": n.body,
        "color": n.color,
        "author_id": n.author_id,
        "author_name": str(n.author) if n.author else None,
        "created_at": n.created_at.isoformat(),
        "updated_at": n.updated_at.isoformat(),
    }


@router.get("/{property_id}/notes", response=list[NoteOut])
def list_notes(request: HttpRequest, property_id: int):
    get_object_or_404(Property, pk=property_id)
    return [_note_dict(n) for n in PropertyNote.objects.filter(property_id=property_id)]


@router.post("/{property_id}/notes", response=NoteOut)
def create_note(request: HttpRequest, property_id: int, payload: NoteIn):
    prop = get_object_or_404(Property, pk=property_id)
    note = PropertyNote.objects.create(
        property=prop,
        author=request.user,
        body=payload.body,
        color=payload.color,
    )
    return _note_dict(note)


@router.patch("/{property_id}/notes/{note_id}", response=NoteOut)
def update_note(request: HttpRequest, property_id: int, note_id: int, payload: NoteIn):
    note = get_object_or_404(PropertyNote, pk=note_id, property_id=property_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(note, k, v)
    note.save()
    return _note_dict(note)


@router.delete("/{property_id}/notes/{note_id}")
def delete_note(request: HttpRequest, property_id: int, note_id: int):
    note = get_object_or_404(PropertyNote, pk=note_id, property_id=property_id)
    note.delete()
    return {"detail": "deleted"}


# ── POI refresh endpoint ───────────────────────────────────────────────────────

@router.post("/{property_id}/refresh-poi")
def refresh_poi(request: HttpRequest, property_id: int):
    """Trigger a Swisstopo POI fetch for this property (async-friendly)."""
    p = get_object_or_404(Property, pk=property_id)
    if p.latitude is None or p.longitude is None:
        return {"detail": "No coordinates — skipped.", "poi_json": {}}
    from .poi import fetch_poi
    poi = fetch_poi(p.latitude, p.longitude)
    p.poi_json = poi
    p.save(update_fields=["poi_json"])
    return {"detail": "POI refreshed.", "poi_json": poi}
