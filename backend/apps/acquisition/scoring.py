"""Deterministic 0-100 seller-likelihood score.

ONLY legally-available signals are used. There is no machine-learned model
and no restricted/scraped data: the score is a transparent weighted sum so
a broker can always explain *why* a prospect ranks where it does.

Signals and weights (max contribution, summing to 100):

  ownership_years      0-30  Longer tenure → higher turnover propensity.
                             Ramps linearly, saturating at 20 years.
                             pts = min(years, 20) / 20 * 30
  building_permit_filed 0-25 Public Baugesuch often precedes a sale
                             (renovate-to-sell, or pre-sale prep). Boolean.
  price_trend_pct      0-20  Rising area prices motivate cashing out.
                             Positive trend only; capped at +15%.
                             pts = clamp(trend, 0, 15) / 15 * 20
  renovation_recent    0-15  A recently renovated property is more
                             "sale-ready". Boolean.
  life_event_public    0-10  Public company / Handelsregister-style flag
                             (e.g. liquidation, succession) — only ever
                             from PUBLIC registers, never private data.
                             Boolean.

Any missing signal contributes 0. Result is clamped to [0, 100] and
rounded to an int so it is stable across machines and runs.
"""

from __future__ import annotations

W_OWNERSHIP = 30
W_PERMIT = 25
W_PRICE_TREND = 20
W_RENOVATION = 15
W_LIFE_EVENT = 10

OWNERSHIP_SATURATION_YEARS = 20
PRICE_TREND_CAP_PCT = 15.0


def _num(value, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def score(signals: dict) -> int:
    """Map a legally-available signal dict to a deterministic 0-100 score."""
    signals = signals or {}

    years = max(0.0, _num(signals.get("ownership_years")))
    ownership_pts = (
        min(years, OWNERSHIP_SATURATION_YEARS) / OWNERSHIP_SATURATION_YEARS
    ) * W_OWNERSHIP

    permit_pts = W_PERMIT if bool(signals.get("building_permit_filed")) else 0

    trend = _num(signals.get("price_trend_pct"))
    trend = max(0.0, min(trend, PRICE_TREND_CAP_PCT))
    trend_pts = (trend / PRICE_TREND_CAP_PCT) * W_PRICE_TREND

    reno_pts = W_RENOVATION if bool(signals.get("renovation_recent")) else 0
    life_pts = W_LIFE_EVENT if bool(signals.get("life_event_public")) else 0

    total = ownership_pts + permit_pts + trend_pts + reno_pts + life_pts
    return max(0, min(100, round(total)))
