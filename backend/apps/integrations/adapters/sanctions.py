"""Sanctions / watchlist screening adapter — HONEST STUB.

KYC screening (GwG) requires checking a contact against published
sanctions lists. The relevant Swiss/EU sources are *public and free*:

  - SECO sanctions list (Switzerland), open dataset
  - EU consolidated financial sanctions list (FSF), open dataset
  - (optionally) UN consolidated list, OFAC SDN

This adapter is the single place to wire those datasets when going live.
Until then `screen()` is an HONEST stub: it NEVER fabricates a hit. It
returns `hit=False` with a message that plainly states no list is wired,
so the broker is not misled into thinking a contact was actually cleared
against a real list.
"""

from __future__ import annotations

# Set to a populated structure (e.g. loaded SECO/EU entries) to go live.
# Kept None here so behaviour is unambiguously "not wired".
_SANCTIONS_DATASET = None

_STUB_SOURCE = (
    "SECO/EU public list — adapter stub; wire the open dataset to go live"
)


def test(config: dict) -> tuple[bool, str]:
    """Connectivity / configuration probe (Integrations 'Test' button)."""
    if _SANCTIONS_DATASET is None:
        return (
            False,
            "Sanctions screening not wired — SECO/EU public datasets are "
            "free and open; load them in adapters/sanctions.py to go live. "
            "Screening currently returns no-hit (honest stub).",
        )
    return (True, "Sanctions dataset loaded.")


def screen(name: str) -> dict:
    """Screen a person/company name against sanctions lists.

    Returns {"hit": bool, "source": str}. With no real dataset configured
    this NEVER reports a hit — fabricating one would be dishonest and
    dangerous. It honestly signals that screening is not yet live.
    """
    cleaned = (name or "").strip()

    if _SANCTIONS_DATASET is None:
        # Honest stub: no list wired → no hit, and we say so.
        return {"hit": False, "source": _STUB_SOURCE}

    # Live path (when a real dataset is loaded): exact + simple
    # case-insensitive containment match. Replace with proper fuzzy /
    # transliteration matching when wiring the real dataset.
    needle = cleaned.casefold()
    for entry in _SANCTIONS_DATASET:  # pragma: no cover - no dataset in stub
        if needle and needle in str(entry.get("name", "")).casefold():
            return {
                "hit": True,
                "source": entry.get("list", "SECO/EU consolidated list"),
            }
    return {"hit": False, "source": "SECO/EU consolidated list (no match)"}
