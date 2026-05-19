"""Contacts API."""

from decimal import Decimal

from django.http import HttpRequest, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone as tz
from ninja import Query, Router, Schema
from ninja.pagination import LimitOffsetPagination, paginate

from .models import (
    BuyerProfile,
    Contact,
    ContactActivity,
    ContactMortgage,
    SearchProfile,
)

try:
    from apps.openapi.events import emit as emit_webhook
except Exception:  # noqa: BLE001 — webhook emission is best-effort

    def emit_webhook(*args, **kwargs):  # type: ignore[misc]
        return None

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
    polygon_geojson: dict | None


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
    out = _contact_detail_dict(c)
    emit_webhook(c.agency_id, "contact.created", out)
    return out


@router.patch("/{contact_id}", response=ContactDetailOut)
def update_contact(request: HttpRequest, contact_id: int, payload: ContactIn):
    c = get_object_or_404(Contact, pk=contact_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(c, k, v)
    c.save()
    out = _contact_detail_dict(c)
    emit_webhook(c.agency_id, "contact.updated", out)
    return out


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
    # E4: optional polygon (GeoJSON Polygon object or null)
    polygon_geojson: dict | None = None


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
    from .activity import log

    get_object_or_404(Contact, pk=contact_id)
    # Route through the centralized A2 helper — it also triggers the
    # debounced B1 buyer-profile refresh.
    activity = log(
        contact_id,
        payload.kind,
        payload.title,
        body=payload.body,
        related_property=payload.related_property_id,
        occurred_at=payload.occurred_at or None,
        user=request.user,
    )
    return _activity_dict(activity)


class BuyerProfileOut(Schema):
    contact_id: int
    summary: str
    signals_json: dict
    budget_estimate: Decimal | None
    confidence: float
    refreshed_at: str | None
    updated_at: str
    configured: bool  # whether an AI provider exists for this agency


@router.get("/{contact_id}/buyer-profile", response=BuyerProfileOut)
def get_buyer_profile(request: HttpRequest, contact_id: int, refresh: bool = False):
    """Return the evolving AI buyer profile, refreshing on demand.

    `?refresh=true` forces a re-derive (otherwise it's the debounced one the
    activity stream maintains). Always 200 — `summary` is "" until enough
    signal exists, `configured=false` when no AI provider is set up.
    """
    from apps.ai.services import resolve_client

    from .buyer_profile import refresh as do_refresh

    c = get_object_or_404(Contact, pk=contact_id)
    profile = BuyerProfile.objects.filter(contact=c).first()
    if refresh or profile is None:
        profile = do_refresh(c, force=refresh) or profile

    configured = resolve_client(c.agency_id) is not None
    if profile is None:
        return {
            "contact_id": c.id,
            "summary": "",
            "signals_json": {},
            "budget_estimate": None,
            "confidence": 0.0,
            "refreshed_at": None,
            "updated_at": c.updated_at.isoformat(),
            "configured": configured,
        }
    return {
        "contact_id": c.id,
        "summary": profile.summary,
        "signals_json": profile.signals_json or {},
        "budget_estimate": profile.budget_estimate,
        "confidence": profile.confidence,
        "refreshed_at": profile.refreshed_at.isoformat() if profile.refreshed_at else None,
        "updated_at": profile.updated_at.isoformat(),
        "configured": configured,
    }


class ConversationMessageOut(Schema):
    id: int
    folder: str
    direction: str  # inbound | outbound (derived from folder)
    subject: str
    preview: str
    from_name: str
    from_address: str
    intent: str
    thread_id: str
    received_at: str
    read: bool


class ConversationGroupOut(Schema):
    property_id: int | None
    property_title: str
    property_reference: str
    message_count: int
    last_received_at: str
    messages: list[ConversationMessageOut]


@router.get("/{contact_id}/conversations", response=list[ConversationGroupOut])
def get_conversations(request: HttpRequest, contact_id: int):
    """B2 — every email linked to this contact, grouped by listing.

    Surfaces "this buyer asked about 3 listings" — the cross-listing view
    Nestermind auto-threads. Read-only over `communications.EmailMessage`
    (FK already exists; no model changes).
    """
    from apps.communications.models import EmailMessage

    c = get_object_or_404(Contact, pk=contact_id)
    msgs = (
        EmailMessage.objects.filter(contact=c, agency_id=c.agency_id)
        .select_related("related_property")
        .order_by("-received_at")
    )

    groups: dict[int | None, dict] = {}
    for m in msgs:
        key = m.related_property_id
        if key not in groups:
            prop = m.related_property if m.related_property_id else None
            groups[key] = {
                "property_id": key,
                "property_title": prop.title if prop else "Unassigned",
                "property_reference": getattr(prop, "reference", "") if prop else "",
                "message_count": 0,
                "last_received_at": m.received_at.isoformat(),
                "messages": [],
            }
        g = groups[key]
        g["message_count"] += 1
        g["messages"].append(
            {
                "id": m.id,
                "folder": m.folder,
                "direction": "outbound" if m.folder == "sent" else "inbound",
                "subject": m.subject,
                "preview": (m.body_text or "")[:160].replace("\n", " "),
                "from_name": m.from_name,
                "from_address": m.from_address,
                "intent": m.intent,
                "thread_id": m.thread_id,
                "received_at": m.received_at.isoformat(),
                "read": m.read,
            }
        )

    out = list(groups.values())
    # Listings with the most recent activity first; unassigned last.
    out.sort(key=lambda g: (g["property_id"] is None, g["last_received_at"]), reverse=False)
    out.sort(key=lambda g: g["last_received_at"], reverse=True)
    return out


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
        "polygon_geojson": sp.polygon_geojson,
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


# ---------------------------------------------------------------------------
# E4 — vCard export (RFC 6350)
# ---------------------------------------------------------------------------

@router.get("/{contact_id}/vcard")
def download_vcard(request: HttpRequest, contact_id: int):
    """Return an RFC-6350 .vcf file for the contact."""
    c = get_object_or_404(Contact, pk=contact_id)

    def _esc(s: str) -> str:
        """Escape special vCard characters."""
        return s.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n")

    lines: list[str] = [
        "BEGIN:VCARD",
        "VERSION:3.0",
    ]

    # FN + N
    fn = c.display_name
    lines.append(f"FN:{_esc(fn)}")
    lines.append(f"N:{_esc(c.last_name)};{_esc(c.first_name)};;;")

    if c.company_name:
        lines.append(f"ORG:{_esc(c.company_name)}")

    if c.email:
        lines.append(f"EMAIL;TYPE=INTERNET:{c.email}")

    if c.phone:
        lines.append(f"TEL;TYPE=WORK,VOICE:{c.phone}")

    if c.mobile:
        lines.append(f"TEL;TYPE=CELL:{c.mobile}")

    if c.street or c.city:
        lines.append(
            f"ADR;TYPE=HOME:;;{_esc(c.street)};{_esc(c.city)};;{c.zip_code};{c.country}"
        )

    if c.birthdate:
        lines.append(f"BDAY:{c.birthdate.strftime('%Y%m%d')}")

    if c.notes:
        # vCard NOTE folds at 75 chars per line
        note_line = f"NOTE:{_esc(c.notes)}"
        lines.append(note_line)

    lines.append(f"REV:{tz.now().strftime('%Y%m%dT%H%M%SZ')}")
    lines.append("END:VCARD")

    vcf = "\r\n".join(lines) + "\r\n"
    safe_name = "".join(ch if ch.isalnum() or ch in ("-", "_") else "_" for ch in fn)
    response = HttpResponse(vcf, content_type="text/vcard; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{safe_name}.vcf"'
    return response


# ---------------------------------------------------------------------------
# E4 — Address-sheet PDF (WeasyPrint)
# ---------------------------------------------------------------------------

@router.get("/{contact_id}/address-sheet")
def download_address_sheet(request: HttpRequest, contact_id: int):
    """Return a one-page WeasyPrint PDF address sheet for the contact."""
    try:
        import weasyprint  # noqa: PLC0415 — optional dep; avoids import-time crash
    except ImportError as exc:
        from ninja.errors import HttpError
        raise HttpError(503, "PDF generation unavailable (weasyprint not installed)") from exc

    from django.template.loader import render_to_string

    c = get_object_or_404(Contact, pk=contact_id)
    agency = getattr(c, "agency", None)

    html_str = render_to_string(
        "contacts/contact_sheet.html",
        {
            "contact": c,
            "agency": agency,
            "generated_at": tz.now().strftime("%d.%m.%Y %H:%M"),
        },
    )

    pdf_bytes = weasyprint.HTML(string=html_str).write_pdf()

    safe_name = "".join(
        ch if ch.isalnum() or ch in ("-", "_") else "_" for ch in c.display_name
    )
    response = HttpResponse(pdf_bytes, content_type="application/pdf")
    response["Content-Disposition"] = f'attachment; filename="{safe_name}_address-sheet.pdf"'
    return response


# ---------------------------------------------------------------------------
# E4 — ContactMortgage CRUD
# ---------------------------------------------------------------------------

class MortgageOut(Schema):
    id: int
    lender: str
    amount: Decimal | None
    rate: Decimal | None
    term_end: str | None
    notes: str
    created_at: str
    updated_at: str


class MortgageIn(Schema):
    lender: str = ""
    amount: float | None = None
    rate: float | None = None
    term_end: str | None = None  # ISO date string
    notes: str = ""


@router.get("/{contact_id}/mortgages", response=list[MortgageOut])
def list_mortgages(request: HttpRequest, contact_id: int):
    c = get_object_or_404(Contact, pk=contact_id)
    return [_mortgage_dict(m) for m in c.mortgages.all()]


@router.post("/{contact_id}/mortgages", response=MortgageOut)
def create_mortgage(request: HttpRequest, contact_id: int, payload: MortgageIn):
    c = get_object_or_404(Contact, pk=contact_id)
    data = payload.dict()
    term_end_str = data.pop("term_end", None)
    term_end = None
    if term_end_str:
        from datetime import date
        try:
            term_end = date.fromisoformat(term_end_str[:10])
        except ValueError:
            pass
    m = ContactMortgage.objects.create(contact=c, term_end=term_end, **data)
    return _mortgage_dict(m)


@router.patch("/{contact_id}/mortgages/{mortgage_id}", response=MortgageOut)
def update_mortgage(request: HttpRequest, contact_id: int, mortgage_id: int, payload: MortgageIn):
    m = get_object_or_404(ContactMortgage, pk=mortgage_id, contact_id=contact_id)
    data = payload.dict(exclude_unset=True)
    term_end_str = data.pop("term_end", None)
    if term_end_str is not None:
        from datetime import date
        try:
            m.term_end = date.fromisoformat(term_end_str[:10])
        except ValueError:
            m.term_end = None
    for k, v in data.items():
        setattr(m, k, v)
    m.save()
    return _mortgage_dict(m)


@router.delete("/{contact_id}/mortgages/{mortgage_id}")
def delete_mortgage(request: HttpRequest, contact_id: int, mortgage_id: int):
    m = get_object_or_404(ContactMortgage, pk=mortgage_id, contact_id=contact_id)
    m.delete()
    return {"detail": "deleted"}


def _mortgage_dict(m: ContactMortgage) -> dict:
    return {
        "id": m.id,
        "lender": m.lender,
        "amount": m.amount,
        "rate": m.rate,
        "term_end": m.term_end.isoformat() if m.term_end else None,
        "notes": m.notes,
        "created_at": m.created_at.isoformat(),
        "updated_at": m.updated_at.isoformat(),
    }


# ---------------------------------------------------------------------------
# E4 — DSG self-service token mint (authenticated endpoint)
# ---------------------------------------------------------------------------

@router.post("/{contact_id}/dsg-token")
def mint_dsg_token(request: HttpRequest, contact_id: int):
    """Mint a DSG self-service token for the contact.

    Returns the full self-service URL the agent can share with the contact.
    The URL points to the public (unauthenticated) /cp/contact-profile/<token>
    endpoint where the contact can review and update their own data + consent.
    """
    get_object_or_404(Contact, pk=contact_id)  # 404 guard

    from apps.public.tokens import mint as _mint
    token = _mint("contact-profile", {"pk": contact_id})

    return {"token": token, "url": f"/cp/contact-profile/{token}"}
