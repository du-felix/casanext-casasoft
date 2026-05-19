"""Acquisition API — predict likely sellers, AI-draft outreach.

Honesty contract (do not soften this):
- Swiss land-registry (Grundbuch) ownership data is NEVER scraped. The
  landregistry adapter is a gated stub that always reports the legal
  restriction.
- Cantonal building-permit OPEN data is legal, but its adapter is an
  honest stub until a gazette feed is wired — it returns nothing rather
  than fabricating prospects.
- The feature is REAL today on data the agency already owns: its own
  historical *sold* listings, used as a long-tenure proxy to surface
  addresses worth re-approaching for a new mandate.
"""

from __future__ import annotations

from datetime import date

from django.db.models import Q
from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Query, Router, Schema

from apps.integrations.adapters import landregistry, permits

from . import scoring
from .models import Prospect, ProspectStatus

router = Router(tags=["acquisition"])


# ---------- schemas ----------

class ScanIn(Schema):
    zip: str
    filters: dict | None = None


class ProspectFilters(Schema):
    status: str | None = None


class ProspectOut(Schema):
    id: int
    address: str
    zip: str
    city: str
    owner_name: str
    score: int
    status: str
    signals_json: dict
    lead_id: int | None
    created_at: str
    updated_at: str


class ScanResult(Schema):
    created: int
    note: str
    signal_sources: list[dict]


class DraftResult(Schema):
    draft: str
    configured: bool


def _agency_id(request: HttpRequest) -> int | None:
    return getattr(request.user, "agency_id", None)


def _prospect_qs(request: HttpRequest):
    qs = Prospect.objects.select_related("lead")
    if not request.user.is_superuser and _agency_id(request):
        qs = qs.filter(agency_id=_agency_id(request))
    return qs


def _to_out(p: Prospect) -> dict:
    return {
        "id": p.id,
        "address": p.address,
        "zip": p.zip,
        "city": p.city,
        "owner_name": p.owner_name,
        "score": p.score,
        "status": p.status,
        "signals_json": p.signals_json or {},
        "lead_id": p.lead_id,
        "created_at": p.created_at.isoformat(),
        "updated_at": p.updated_at.isoformat(),
    }


# ---------- endpoints ----------

@router.post("/scan", response=ScanResult)
def scan(request: HttpRequest, payload: ScanIn):
    """Pull legal signals for a ZIP and seed scored Prospects.

    Signal source 1 — cantonal building-permit OPEN data: queried via the
    permits adapter. Stub until a gazette feed is wired → contributes none.

    Signal source 2 — land registry (Grundbuch): a gated adapter, never
    scraped; reported honestly, never used to invent prospects.

    Signal source 3 — the agency's OWN historical sold listings: real,
    legal, and owned by the tenant. Long-tenure-proxy prospects are seeded
    from these so the feature works end-to-end today.
    """
    agency_id = _agency_id(request)
    zip_code = (payload.zip or "").strip()

    # --- source 1: public building-permit open data (honest stub) ---
    permit_ok, permit_msg = permits.test({})
    permit_hits = permits.fetch(zip_code, {})  # [] until wired

    # --- source 2: land registry (gated, never scraped) ---
    lr_ok, lr_msg = landregistry.test({})

    # --- source 3: the agency's own historical sold listings ---
    from apps.properties.models import Property, PropertyStatus

    created = 0
    if agency_id:
        sold = (
            Property.objects.filter(
                agency_id=agency_id, status=PropertyStatus.SOLD
            )
            .filter(Q(zip_code=zip_code) | Q(zip_code__startswith=zip_code[:2]))
            .order_by("-updated_at")[:8]
        )
        for prop in sold:
            addr = " ".join(
                part for part in [prop.street, prop.street_number] if part
            ).strip() or prop.title

            # Tenure proxy from PUBLIC/own data only: years since the
            # building was (re)built or last renovated.
            ref_year = prop.year_renovated or prop.year_built
            ownership_years = (
                max(0, date.today().year - ref_year) if ref_year else 0
            )
            signals = {
                "ownership_years": ownership_years,
                # We do NOT claim a permit/life-event we cannot verify.
                "building_permit_filed": False,
                "price_trend_pct": 0,
                "renovation_recent": bool(
                    prop.year_renovated
                    and (date.today().year - prop.year_renovated) <= 5
                ),
                "life_event_public": False,
                "_origin": "agency_sold_history",
                "_source_property_id": prop.id,
            }
            obj, was_created = Prospect.objects.get_or_create(
                agency_id=agency_id,
                address=addr,
                zip=prop.zip_code or zip_code,
                defaults={
                    "city": prop.city,
                    "owner_name": "",
                    "signals_json": signals,
                    "score": scoring.score(signals),
                },
            )
            if was_created:
                created += 1

    note = (
        f"{created} prospect(s) seeded from this agency's own sold-listing "
        "history (legal, tenant-owned data). Building-permit open data is "
        f"STUBBED ({permit_msg}); land-registry/Grundbuch is GATED and never "
        f"scraped ({lr_msg}). No restricted or scraped data was used."
    )

    return {
        "created": created,
        "note": note,
        "signal_sources": [
            {
                "source": "agency_sold_history",
                "status": "live",
                "detail": "Agency's own historical sold listings (legal).",
            },
            {
                "source": "building_permits",
                "status": "stub" if not permit_ok else "live",
                "detail": permit_msg,
                "hits": len(permit_hits),
            },
            {
                "source": "land_registry",
                "status": "gated",
                "detail": lr_msg,
            },
        ],
    }


@router.get("/prospects", response=list[ProspectOut])
def list_prospects(request: HttpRequest, filters: ProspectFilters = Query(...)):  # noqa: B008
    qs = _prospect_qs(request)
    if filters.status:
        qs = qs.filter(status=filters.status)
    # Model Meta already orders by -score, -created_at (highest/newest).
    return [_to_out(p) for p in qs]


@router.post("/{prospect_id}/draft-outreach", response=DraftResult)
def draft_outreach(request: HttpRequest, prospect_id: int):
    """AI-draft a short, personalized DE acquisition letter.

    Grounded strictly in the prospect's address/area — no invented facts,
    no figures the data does not support. If no AI provider is configured
    we return {draft:"", configured:false} (never a 503).
    """
    prospect = get_object_or_404(_prospect_qs(request), pk=prospect_id)

    from apps.ai.services import chat, resolve_client

    resolved = resolve_client(_agency_id(request))
    if resolved is None:
        return {"draft": "", "configured": False}

    system = (
        "Du bist ein erfahrener Schweizer Immobilienmakler und schreibst "
        "einen kurzen, persönlichen Akquise-Brief auf Deutsch (Sie-Form), "
        "in dem du dem Eigentümer anbietest, sein Objekt zu bewerten und "
        "bei einem allfälligen Verkauf zu begleiten. Maximal 130 Wörter, "
        "höflich, kein Druck. WICHTIG: Erfinde KEINE Fakten, Zahlen, "
        "Marktpreise oder Eigentumsverhältnisse. Beziehe dich nur auf die "
        "Adresse und die Region, sonst auf nichts."
    )
    area = f"{prospect.address}, {prospect.zip} {prospect.city}".strip(", ")
    user = (
        f"Objekt-Adresse / Region: {area}. "
        "Schreibe den Brief. Keine Platzhalter in eckigen Klammern, "
        "ausser der Unterschrift am Ende ([Ihr Name], [Agentur])."
    )

    draft, _meta = chat(
        resolved,
        [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        max_tokens=400,
        temperature=0.5,
    )

    signals = prospect.signals_json or {}
    signals["outreach"] = {
        "draft": draft,
        "lang": "de",
        "generated_at": date.today().isoformat(),
    }
    prospect.signals_json = signals
    prospect.save(update_fields=["signals_json", "updated_at"])

    return {"draft": draft, "configured": True}


@router.post("/{prospect_id}/convert", response=ProspectOut)
def convert(request: HttpRequest, prospect_id: int):
    """Convert a Prospect into a real seller Lead and link it back."""
    prospect = get_object_or_404(_prospect_qs(request), pk=prospect_id)

    from apps.contacts.models import Contact
    from apps.leads.models import Lead, Source, Stage

    agency_id = prospect.agency_id

    # Lead.contact is non-null → materialize a seller-kind contact for the
    # owner (name may be unknown; that's honest, we don't fabricate one).
    name = (prospect.owner_name or "").strip()
    first, _, last = name.partition(" ")
    contact = Contact.objects.create(
        agency_id=agency_id,
        kind=Contact.Kind.SELLER,
        first_name=first,
        last_name=last,
        notes=(
            f"Acquisition prospect — {prospect.address}, "
            f"{prospect.zip} {prospect.city}. "
            f"Seller-likelihood score {prospect.score}/100."
        ),
    )

    lead = Lead.objects.create(
        agency_id=agency_id,
        contact=contact,
        assigned_to=request.user if request.user.is_authenticated else None,
        title=f"Mandate acquisition — {prospect.address}",
        stage=Stage.NEW,
        source=Source.OTHER,
        probability=min(100, prospect.score),
        notes=(
            "Auto-created from Acquisition prospect. Seller-likelihood "
            f"score {prospect.score}/100. Signals (legal/own-data only): "
            f"{prospect.signals_json}"
        ),
    )

    prospect.lead = lead
    prospect.status = ProspectStatus.CONTACTED
    prospect.save(update_fields=["lead", "status", "updated_at"])

    return _to_out(prospect)
