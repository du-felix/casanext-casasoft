"""Branded exposé PDF generation (A1).

The render pipeline is non-AI: a Django template + WeasyPrint. The marketing
copy is *optionally* AI-drafted — if the agency has an AI provider configured
we use it, otherwise we fall back honestly to the listing's own description.
We never invent copy or claim AI involvement when there was none.

The AI marketing copy is produced by the same logic as `apps/ai/api.draft_expose`
(shared system prompt `DRAFT_EXPOSE` + `apps/ai/services.chat`). When no AI
credential is configured we fall back to the property's own description so the
PDF is still useful — the endpoint reports `ai_used=False` in that case.
"""

from __future__ import annotations

from decimal import Decimal

from django.template.loader import render_to_string

from apps.ai.prompts import DRAFT_EXPOSE
from apps.ai.services import chat, resolve_client
from apps.properties.models import Property


def _draft_copy(prop, language: str, tone: str) -> tuple[str, bool]:
    """Return (copy, generated_by_ai). Falls back to the listing's own text."""
    fallback = prop.description or prop.title
    try:
        from apps.ai.prompts import DRAFT_EXPOSE
        from apps.ai.services import chat, resolve_client

        resolved = resolve_client(prop.agency_id)
        if resolved is None:
            return fallback, False
        facts = (
            f"{prop.title} — {prop.get_property_type_display()} in {prop.city}. "
            f"{prop.rooms or '?'} rooms, {prop.living_surface or '?'} m². "
            f"Price {prop.currency} {prop.price or 'on request'}. "
            f"Existing description: {prop.description[:600]}"
        )
        content, _meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": DRAFT_EXPOSE},
                {
                    "role": "user",
                    "content": f"Property facts:\n{facts}\n\nWrite the exposé text in {language}. Tone: {tone}.",
                },
            ],
            max_tokens=600,
        )
        text = (content or "").strip()
        return (text, True) if text else (fallback, False)
    except Exception:
        # AI not configured / provider error → honest fallback, no fake claim.
        return fallback, False


def render_expose_pdf(prop, *, language: str = "de", tone: str = "professional") -> tuple[bytes, bool]:
    """Render the branded A4 exposé. Returns (pdf_bytes, generated_by_ai)."""
    from weasyprint import HTML

    agency = prop.agency
    media = list(prop.media.filter(kind="photo").order_by("-is_primary", "sort_order", "id"))
    hero = media[0].url if media else ""
    gallery = [m.url for m in media[1:7]]
    copy, by_ai = _draft_copy(prop, language, tone)

    price_display = ""
    if prop.price is not None:
        price_display = f"{prop.price:,.0f}".replace(",", "'")

    html = render_to_string(
        "expose.html",
        {
            "property": prop,
            "agency": agency,
            "title": prop.title,
            "language": language,
            "accent": agency.accent_color or "#3B82F6",
            "price_display": price_display,
            "hero": hero,
            "gallery": gallery,
            "copy": copy,
            "generated_by_ai": by_ai,
        },
    )
    pdf = HTML(string=html).write_pdf()
    return pdf, by_ai


# ---------------------------------------------------------------------------
# Net-new helpers from the calm-spark track (richer brochure layout). The
# active render path above is the verified base; these are preserved so the
# calm-spark copy/labelling helpers remain importable.
# ---------------------------------------------------------------------------

# Display labels (kept local so this module has no frontend coupling).
_TYPE_LABEL = {
    "apartment": "Apartment",
    "house": "House",
    "villa": "Villa",
    "loft": "Loft",
    "studio": "Studio",
    "office": "Office",
    "retail": "Retail",
    "land": "Land / Plot",
    "parking": "Parking",
    "commercial": "Commercial",
    "industrial": "Industrial",
    "other": "Property",
}
_OFFER_LABEL = {"sale": "For sale", "rent": "To let"}

# Minimal section/i18n strings for the four supported languages.
_STRINGS = {
    "en": {
        "about": "About this property",
        "key_data": "Key data",
        "features": "Features & amenities",
        "gallery": "Gallery",
        "disclaimer": (
            "This document is for information purposes only and forms no part of "
            "any contract. Areas and figures are approximate and subject to "
            "confirmation. Errors and omissions excepted."
        ),
    },
    "de": {
        "about": "Objektbeschreibung",
        "key_data": "Eckdaten",
        "features": "Ausstattung & Merkmale",
        "gallery": "Galerie",
        "disclaimer": (
            "Dieses Dokument dient nur zu Informationszwecken und ist nicht "
            "Vertragsbestandteil. Flächen und Angaben sind ungefähr und unter "
            "Vorbehalt. Irrtümer vorbehalten."
        ),
    },
    "fr": {
        "about": "Description du bien",
        "key_data": "Données clés",
        "features": "Équipements & caractéristiques",
        "gallery": "Galerie",
        "disclaimer": (
            "Ce document est fourni à titre indicatif et ne fait pas partie d’un "
            "contrat. Les surfaces et chiffres sont approximatifs et sous réserve. "
            "Sous réserve d’erreurs."
        ),
    },
    "it": {
        "about": "Descrizione dell’immobile",
        "key_data": "Dati principali",
        "features": "Dotazioni & caratteristiche",
        "gallery": "Galleria",
        "disclaimer": (
            "Il presente documento è fornito a scopo informativo e non costituisce "
            "parte di alcun contratto. Superfici e dati sono approssimativi e con "
            "riserva. Salvo errori e omissioni."
        ),
    },
}

# Feature flag → label per language.
_FEATURE_LABELS = {
    "has_balcony": {"en": "Balcony", "de": "Balkon", "fr": "Balcon", "it": "Balcone"},
    "has_terrace": {"en": "Terrace", "de": "Terrasse", "fr": "Terrasse", "it": "Terrazza"},
    "has_garden": {"en": "Garden", "de": "Garten", "fr": "Jardin", "it": "Giardino"},
    "has_garage": {"en": "Garage", "de": "Garage", "fr": "Garage", "it": "Garage"},
    "has_elevator": {"en": "Elevator", "de": "Lift", "fr": "Ascenseur", "it": "Ascensore"},
    "has_basement": {"en": "Basement", "de": "Keller", "fr": "Cave", "it": "Cantina"},
    "is_furnished": {"en": "Furnished", "de": "Möbliert", "fr": "Meublé", "it": "Arredato"},
    "pets_allowed": {"en": "Pets allowed", "de": "Haustiere erlaubt", "fr": "Animaux admis", "it": "Animali ammessi"},
    "wheelchair_accessible": {
        "en": "Step-free access",
        "de": "Barrierefrei",
        "fr": "Accès PMR",
        "it": "Accesso disabili",
    },
}


def _fmt_price(prop: Property) -> str:
    if prop.price_on_request or prop.price is None:
        return "Price on request"
    return f"{prop.currency} {int(prop.price):,}".replace(",", "’")


def _photo_urls(prop: Property) -> list[str]:
    return [
        m.url
        for m in prop.media.filter(kind="photo").order_by("-is_primary", "sort_order", "id")
        if m.url
    ]


def _property_facts_text(prop: Property) -> str:
    """Compact bullet list of the property's facts — the LLM pre-prompt."""
    bits: list[str] = [
        f"Title: {prop.title}",
        f"Type: {_TYPE_LABEL.get(prop.property_type, prop.property_type)}",
        f"Offer: {_OFFER_LABEL.get(prop.offer_type, prop.offer_type)}",
        f"Location: {prop.zip_code} {prop.city}"
        + (f", {prop.region}" if prop.region else ""),
    ]
    if prop.price and not prop.price_on_request:
        bits.append(f"Price: {prop.currency} {int(prop.price):,}")
    if prop.rooms:
        bits.append(f"Rooms: {prop.rooms}")
    if prop.bedrooms:
        bits.append(f"Bedrooms: {prop.bedrooms}")
    if prop.bathrooms:
        bits.append(f"Bathrooms: {prop.bathrooms}")
    if prop.living_surface:
        bits.append(f"Living surface: {prop.living_surface} m²")
    if prop.plot_surface:
        bits.append(f"Plot: {prop.plot_surface} m²")
    if prop.year_built:
        bits.append(f"Year built: {prop.year_built}")
    if prop.year_renovated:
        bits.append(f"Renovated: {prop.year_renovated}")
    if prop.energy_certificate:
        bits.append(f"Energy class: {prop.energy_certificate}")
    if prop.heating_type:
        bits.append(f"Heating: {prop.heating_type}")
    feats = [
        v["en"]
        for k, v in _FEATURE_LABELS.items()
        if getattr(prop, k, False)
    ]
    if feats:
        bits.append("Features: " + ", ".join(feats))
    if prop.description:
        bits.append(f"Existing description: {prop.description[:600]}")
    return "\n".join(bits)


def generate_copy(prop: Property, language: str, tone: str) -> tuple[str, dict | None]:
    """Return (marketing_copy, ai_meta|None).

    Mirrors `apps/ai/api.draft_expose` — same prompt, same `chat()` dispatch.
    Falls back to the property description when AI is not configured/fails.
    """
    resolved = resolve_client(prop.agency_id)
    fallback = (prop.description or "").strip()
    if resolved is None:
        return fallback, None

    user_msg = (
        f"Property facts:\n{_property_facts_text(prop)}\n\n"
        f"Write the exposé text in {language}. Tone: {tone}."
    )
    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": DRAFT_EXPOSE},
                {"role": "user", "content": user_msg},
            ],
            max_tokens=600,
        )
        text = content.strip()
        return (text or fallback), (meta if text else None)
    except Exception:  # noqa: BLE001 — never let copy gen break the PDF
        return fallback, None


_DETAIL_LABELS = {
    "en": dict(rooms="Rooms", beds="Bedrooms", baths="Bathrooms", living="Living area",
               plot="Plot", floor="Floor", built="Year built", renov="Renovated",
               energy="Energy class", heat="Heating", avail="Available from", ref="Reference"),
    "de": dict(rooms="Zimmer", beds="Schlafzimmer", baths="Badezimmer", living="Wohnfläche",
               plot="Grundstück", floor="Etage", built="Baujahr", renov="Renoviert",
               energy="Energieklasse", heat="Heizung", avail="Verfügbar ab", ref="Referenz"),
    "fr": dict(rooms="Pièces", beds="Chambres", baths="Salles de bain", living="Surface habitable",
               plot="Terrain", floor="Étage", built="Année", renov="Rénové",
               energy="Classe énergie", heat="Chauffage", avail="Disponible dès", ref="Référence"),
    "it": dict(rooms="Locali", beds="Camere", baths="Bagni", living="Superficie",
               plot="Terreno", floor="Piano", built="Anno", renov="Ristrutturato",
               energy="Classe energetica", heat="Riscaldamento", avail="Disponibile da", ref="Riferimento"),
}

_FACT_LABELS = {
    "en": dict(rooms="Rooms", living="Living m²", type="Type", plot="Plot m²"),
    "de": dict(rooms="Zimmer", living="Wohn m²", type="Typ", plot="Land m²"),
    "fr": dict(rooms="Pièces", living="Habitable m²", type="Type", plot="Terrain m²"),
    "it": dict(rooms="Locali", living="Superficie m²", type="Tipo", plot="Terreno m²"),
}


def _detail_rows(prop: Property, lang: str) -> list[dict]:
    rows: list[dict] = []

    def add(k: str, v) -> None:
        if v not in (None, "", 0, Decimal("0")):
            rows.append({"k": k, "v": v})

    labels = _DETAIL_LABELS.get(lang) or _DETAIL_LABELS["en"]
    add(labels["rooms"], prop.rooms)
    add(labels["beds"], prop.bedrooms)
    add(labels["baths"], prop.bathrooms)
    add(labels["living"], f"{prop.living_surface} m²" if prop.living_surface else None)
    add(labels["plot"], f"{prop.plot_surface} m²" if prop.plot_surface else None)
    add(labels["floor"], prop.floor)
    add(labels["built"], prop.year_built)
    add(labels["renov"], prop.year_renovated)
    add(labels["energy"], prop.energy_certificate)
    add(labels["heat"], prop.heating_type)
    add(labels["avail"], prop.available_from.isoformat() if prop.available_from else None)
    add(labels["ref"], prop.reference)
    return rows


def _key_facts(prop: Property, lang: str) -> list[dict]:
    labels = _FACT_LABELS.get(lang) or _FACT_LABELS["en"]
    return [
        {"k": labels["rooms"], "v": prop.rooms or "—"},
        {"k": labels["living"], "v": prop.living_surface or "—"},
        {"k": labels["type"], "v": _TYPE_LABEL.get(prop.property_type, "—")},
        {"k": labels["plot"], "v": prop.plot_surface or "—"},
    ]


def render_expose_pdf_brochure(
    prop: Property,
    *,
    language: str = "en",
    tone: str = "confident",
) -> tuple[bytes, str, bool, dict | None]:
    """Calm-spark multi-page brochure renderer (net-new, preserved on merge).

    The verified base `render_expose_pdf` above is the active path used by the
    `/generate-expose` endpoint. This richer brochure variant is kept available
    for callers that want the (pdf_bytes, marketing_copy, ai_used, ai_meta)
    contract.
    """
    from weasyprint import HTML  # imported lazily — heavy native deps

    lang = (language or "en").lower()[:2]
    if lang not in _STRINGS:
        lang = "en"

    agency = prop.agency
    marketing_copy, ai_meta = generate_copy(prop, language, tone)
    photos = _photo_urls(prop)

    agent = prop.assigned_agent
    agent_ctx = {
        "name": (agent.get_full_name() if agent else "") or (agency.name if agency else "Casanext"),
        "role": "Listing agent" if agent else "",
        "email": (agent.email if agent else "") or (agency.email if agency else ""),
        "phone": (getattr(agent, "phone", "") if agent else "") or (agency.phone if agency else ""),
    }

    features = [
        _FEATURE_LABELS[k].get(lang, _FEATURE_LABELS[k]["en"])
        for k in _FEATURE_LABELS
        if getattr(prop, k, False)
    ]
    if prop.parking_spaces:
        features.append(
            {"en": f"{prop.parking_spaces} parking", "de": f"{prop.parking_spaces} Parkplätze",
             "fr": f"{prop.parking_spaces} places", "it": f"{prop.parking_spaces} posti auto"}.get(
                lang, f"{prop.parking_spaces} parking"
            )
        )

    context = {
        "language": lang,
        "t": _STRINGS[lang],
        "property": prop,
        "agency": agency,
        "agent": agent_ctx,
        "brand_color": (agency.brand_color if agency and agency.brand_color else "#0F172A"),
        "accent_color": (agency.accent_color if agency and agency.accent_color else "#7C5CF6"),
        "logo_url": (agency.logo_url if agency and agency.logo_url else ""),
        "hero_url": photos[0] if photos else "",
        "gallery": photos[1:7],
        "marketing_copy": marketing_copy or "—",
        "type_label": _TYPE_LABEL.get(prop.property_type, "Property"),
        "offer_label": _OFFER_LABEL.get(prop.offer_type, ""),
        "price_display": _fmt_price(prop),
        "location_line": ", ".join(
            x for x in [f"{prop.zip_code} {prop.city}".strip(), prop.region] if x
        ),
        "key_facts": _key_facts(prop, lang),
        "detail_rows": _detail_rows(prop, lang),
        "features": features,
    }

    html = render_to_string("expose.html", context)
    # base_url lets WeasyPrint resolve any relative asset paths if used later.
    pdf_bytes = HTML(string=html, base_url=".").write_pdf()
    return pdf_bytes, (marketing_copy or ""), (ai_meta is not None), ai_meta
