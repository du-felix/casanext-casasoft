"""Land registry (Grundbuch) adapter — intentionally gated, never scraped.

Bulk / programmatic access to the Swiss Grundbuch is legally restricted:
ownership records are not open data and may only be obtained per-parcel with
a legitimate interest, or in bulk under a formal cantonal data agreement.

This adapter is a deliberate honest gate. It does NOT scrape, guess, or
synthesize ownership data. `test()` always reports the legal restriction so
the product never implies it has registry data it is not entitled to.
"""

from __future__ import annotations

RESTRICTED_MESSAGE = (
    "Grundbuch bulk access is legally restricted in CH — "
    "partner/data agreement required; honest gate, never scraped"
)


def test(config: dict) -> tuple[bool, str]:
    """Always (False, ...): the gate stays closed until a data agreement
    is signed and a compliant adapter intentionally replaces this stub."""
    return False, RESTRICTED_MESSAGE


def fetch(zip_code: str, config: dict | None = None) -> list[dict]:
    """No registry data is ever returned from a scrape. Returns []."""
    return []
