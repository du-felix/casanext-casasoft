"""Branded exposé PDF generation (A1).

The render pipeline is non-AI: a Django template + WeasyPrint. The marketing
copy is *optionally* AI-drafted — if the agency has an AI provider configured
we use it, otherwise we fall back honestly to the listing's own description.
We never invent copy or claim AI involvement when there was none.
"""

from __future__ import annotations

from django.template.loader import render_to_string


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
