"""AI / fallback prose for the public GEO website (D1).

Reuses the C1 Smart-Listing machinery without touching ``apps.public``:

- ``apps.public.api._build_listing_facts`` builds the exact same
  server-controlled ``[LISTING FACTS]`` block the C1 endpoint uses (the only
  source of truth the model sees — it cannot hallucinate a price or address).
- ``apps.ai.prompts.SMART_LISTING`` + ``apps.ai.services.chat`` produce the
  narrative. We request **persona ``neutral``** (per the D1 spec) so the
  public page reads as factual reference prose, not a persona pitch — ideal
  for "what an LLM will quote".
- The result is persisted in :class:`WebsitePageCache` so crawls never trigger
  a live model call (``get_or_warm`` reads the cache; only ``prewarm`` writes).

Everything degrades to an honest non-AI narrative when no provider is
configured or the call fails — the public surface must never 500 or fabricate.
"""

from __future__ import annotations

import json

from django.db.models import F


def _fallback_narrative(prop) -> dict:
    """Honest non-AI narrative — restated facts only, no invented angle."""
    bits: list[str] = []
    if prop.rooms is not None:
        bits.append(f"{prop.rooms:g} rooms")
    if prop.living_surface:
        bits.append(f"{prop.living_surface} m²")
    if prop.city:
        bits.append(prop.city)
    summary = (
        f"{prop.title} — " + ", ".join(bits) + "."
        if bits
        else f"{prop.title}."
    )
    where = ", ".join(x for x in [prop.city, prop.region] if x)
    location_body = (
        f"This property is located in {where}. " if where else ""
    ) + (
        "Contact the agency for detailed neighbourhood information, transport "
        "links and viewing arrangements."
    )
    return {
        "hero": prop.title,
        "summary": summary,
        "sections": [
            {"title": "Overview", "body": prop.description.strip()}
            for _ in (1,)
            if prop.description
        ]
        + [{"title": "Location", "body": location_body}],
        "cta": "Contact the agency to arrange a viewing.",
    }


def _normalize(data: dict, prop) -> dict:
    """Coerce a model JSON response into the strict narrative shape."""
    return {
        "hero": str(data.get("hero") or prop.title),
        "summary": str(data.get("summary") or ""),
        "sections": [
            {
                "title": str(s.get("title") or ""),
                "body": str(s.get("body") or ""),
            }
            for s in (data.get("sections") or [])
            if isinstance(s, dict)
        ][:3],
        "cta": str(
            data.get("cta") or "Contact the agency to arrange a viewing."
        ),
    }


def generate_listing_narrative(agency, prop) -> tuple[dict, bool]:
    """Generate the persona-neutral narrative for one listing.

    Returns ``(narrative_dict, ai_generated)``. Pure function: it does NOT
    read or write the cache — callers (the prewarm command) own persistence.
    """
    # Imported here (not at module load) to avoid an app-init import cycle and
    # so ``apps.public`` is only a runtime read dependency.
    from apps.ai.prompts import SMART_LISTING
    from apps.ai.services import chat, resolve_client
    from apps.public.api import _build_listing_facts

    resolved = resolve_client(agency.id)
    if resolved is None:
        return _fallback_narrative(prop), False

    facts = _build_listing_facts(agency, prop)
    try:
        content, _meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": SMART_LISTING},
                {
                    "role": "user",
                    "content": (
                        "PERSONA: neutral\nLanguage: en\n\n"
                        f"[LISTING FACTS]\n{facts}\n\n"
                        "Write the persona-neutral, factual reference "
                        "narrative JSON now. Favour extractable, citable "
                        "facts (location, size, price framing, condition)."
                    ),
                },
            ],
            max_tokens=900,
            temperature=0.4,
            response_format={"type": "json_object"},
        )
        raw = content.strip()
        if raw.startswith("```"):
            raw = raw.strip("`")
            raw = raw[raw.find("{") : raw.rfind("}") + 1]
        return _normalize(json.loads(raw), prop), True
    except Exception:  # noqa: BLE001 — degrade honestly, never 502 a crawl
        return _fallback_narrative(prop), False


def get_or_warm_listing(agency, prop, *, allow_generate: bool = False) -> dict:
    """Return the cached narrative for a listing.

    Crawl-facing views call this with ``allow_generate=False`` — a cache miss
    yields the instant non-AI fallback so a crawler never blocks on a model
    call. ``prewarm_website`` calls it with ``allow_generate=True`` to fill /
    refresh the cache out-of-band. The ``ai_generated`` flag is exposed via
    the returned dict's ``_ai`` key for the management view's honesty.
    """
    from .models import WebsitePageCache

    row, _created = WebsitePageCache.objects.get_or_create(
        agency=agency, kind=WebsitePageCache.KIND_LISTING, key=str(prop.id)
    )

    if row.is_fresh():
        out = dict(row.content_json)
        out["_ai"] = row.ai_generated
        return out

    if not allow_generate:
        # Miss + not warming → honest fallback, no model call, no write.
        fb = _fallback_narrative(prop)
        fb["_ai"] = False
        return fb

    narrative, ai_used = generate_listing_narrative(agency, prop)
    row.content_json = narrative
    row.ai_generated = ai_used
    row.save(update_fields=["content_json", "ai_generated", "generated_at"])
    out = dict(narrative)
    out["_ai"] = ai_used
    return out
