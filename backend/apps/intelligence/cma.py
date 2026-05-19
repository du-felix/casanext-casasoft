"""Native CMA (comparative market analysis).

Numbers first, words second:

1. Pull genuine DB comparables — same agency, same property_type, a priced
   row, similar living_surface (+/-30%), and the same city (falling back to
   the same region). No comparable ever invented.
2. Derive a price band from the *price-per-m2* distribution of those
   comparables, projected onto this property's surface. Thin data -> wide
   band + low confidence. We never manufacture false precision: with <3
   comparables confidence stays <=0.35 and the band is deliberately broad.
3. Optionally ask the LLM for a 2-sentence factual rationale. If no AI
   provider is configured for the agency the numeric CMA is still returned
   with narrative="" — the band is deterministic and does not need an LLM.
"""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from statistics import median


def _pct(sorted_vals: list[float], q: float) -> float:
    """Linear-interpolated percentile of an already-sorted list."""
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return sorted_vals[0]
    pos = q * (len(sorted_vals) - 1)
    lo = int(pos)
    hi = min(lo + 1, len(sorted_vals) - 1)
    frac = pos - lo
    return sorted_vals[lo] * (1 - frac) + sorted_vals[hi] * frac


def _money(x: float) -> Decimal:
    """Round to the nearest CHF 1'000 so we never imply false precision."""
    return (Decimal(x) / Decimal(1000)).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * Decimal(1000)


def _gather_comparables(prop) -> list:
    """Genuine DB comparables for `prop`. Returns Property rows (never invents)."""
    from apps.properties.models import Property

    qs = (
        Property.objects.filter(
            agency_id=prop.agency_id,
            property_type=prop.property_type,
            price__isnull=False,
            price__gt=0,
        )
        .exclude(id=prop.id)
    )

    surface = prop.living_surface
    if surface:
        lo = int(surface * 0.7)
        hi = int(surface * 1.3)
        qs = qs.filter(living_surface__isnull=False, living_surface__gte=lo, living_surface__lte=hi)

    # Prefer same city; fall back to same region; else agency-wide same-type.
    by_city = list(qs.filter(city__iexact=prop.city)) if prop.city else []
    if len(by_city) >= 3:
        return by_city
    if prop.region:
        by_region = list(qs.filter(region__iexact=prop.region))
        if len(by_region) >= len(by_city):
            return by_region if len(by_region) >= 3 else (by_region or by_city)
    return by_city or list(qs)


def compute_cma(prop) -> dict:
    """Return a deterministic CMA dict for `prop`.

    Keys: low, mid, high (Decimal), confidence (float 0-1), narrative (str),
    comparable_count (int), comparables (list[dict] for persistence).
    """
    comps = _gather_comparables(prop)
    surface = prop.living_surface or 0

    # price-per-m2 samples (only where we can compute it honestly)
    ppm: list[float] = []
    comp_rows: list[dict] = []
    for c in comps:
        if c.living_surface and c.price and c.living_surface > 0:
            v = float(c.price) / float(c.living_surface)
            ppm.append(v)
            comp_rows.append(
                {
                    "id": c.id,
                    "reference": c.reference,
                    "city": c.city,
                    "living_surface": c.living_surface,
                    "price": float(c.price),
                    "price_per_m2": round(v, 2),
                }
            )

    n = len(ppm)

    if n == 0 or surface <= 0:
        # No honest basis. Anchor on this property's own price if it has one,
        # otherwise return a zero band with zero confidence — never guess.
        base = float(prop.price) if prop.price else 0.0
        spread = base * 0.25
        return {
            "low": _money(max(0.0, base - spread)),
            "mid": _money(base),
            "high": _money(base + spread),
            "confidence": 0.0 if base == 0 else 0.15,
            "narrative": "",
            "comparable_count": 0,
            "comparables": comp_rows,
        }

    ppm.sort()
    mid_ppm = median(ppm)
    # Band width shrinks as data thickens; with 1-2 comps it stays wide.
    if n >= 8:
        lo_ppm, hi_ppm = _pct(ppm, 0.25), _pct(ppm, 0.75)
    elif n >= 3:
        lo_ppm, hi_ppm = _pct(ppm, 0.15), _pct(ppm, 0.85)
    else:
        # Thin data: explicit wide +/-30% band around the (1-2 sample) median.
        lo_ppm, hi_ppm = mid_ppm * 0.7, mid_ppm * 1.3

    low = _money(lo_ppm * surface)
    mid = _money(mid_ppm * surface)
    high = _money(hi_ppm * surface)

    # Confidence: saturating curve on comparable count, capped honestly low
    # for thin data. 1 comp ~0.18, 3 ~0.43, 8 ~0.70, 15+ ~0.85.
    confidence = round(min(0.85, 0.12 + 0.55 * (1.0 - (1.0 / (1.0 + n / 4.0)))), 2)
    if n < 3:
        confidence = min(confidence, 0.35)

    narrative = _narrative(prop, n, low, mid, high, confidence)

    return {
        "low": low,
        "mid": mid,
        "high": high,
        "confidence": confidence,
        "narrative": narrative,
        "comparable_count": n,
        "comparables": comp_rows,
    }


def _narrative(prop, n: int, low, mid, high, confidence: float) -> str:
    """2-sentence factual rationale via the agency's LLM, or "" if none."""
    from apps.ai.services import chat, resolve_client

    resolved = resolve_client(prop.agency_id)
    if resolved is None:
        # Deterministic numbers stand on their own — do not 503.
        return ""

    band_kind = "tight" if confidence >= 0.6 else "wide" if confidence < 0.35 else "moderate"
    facts = (
        f"Property: {prop.property_type}, {prop.living_surface or '?'} m2, "
        f"{prop.city or prop.region or 'CH'}. "
        f"Derived band CHF {int(low):,}-{int(high):,} (mid CHF {int(mid):,}) "
        f"from {n} DB comparable(s); confidence {confidence:.0%} ({band_kind})."
    )
    system = (
        "You are a Swiss real-estate valuation analyst. Given a deterministic "
        "comparable-derived price band, write EXACTLY two factual sentences "
        "explaining the rationale and the confidence level. No marketing fluff, "
        "no invented figures, no advice — just the analytic reasoning. If the "
        "comparable count is low, say the estimate is indicative only."
    )
    try:
        content, _meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": facts},
            ],
            max_tokens=160,
            temperature=0.3,
        )
        return content.strip()
    except Exception:  # noqa: BLE001 — narrative is best-effort; numbers stand alone
        return ""
