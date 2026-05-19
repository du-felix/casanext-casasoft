"""Cantonal building-permit open-data adapter.

Several Swiss cantons publish building-permit / Baugesuch notices as open
data through their official gazette (Amtsblatt) feeds — this is *public*
information and legal to consume. This module is the single place to wire
that feed when the agency picks a canton/source.

Until configured it is an HONEST STUB: `fetch()` returns an empty list and
a message saying so. It NEVER fabricates prospects — a building-permit
signal must come from a real feed or not at all.
"""

from __future__ import annotations

STUB_MESSAGE = (
    "Cantonal building-permit open data — adapter stub; "
    "wire the gazette feed to go live"
)


def test(config: dict) -> tuple[bool, str]:
    """Returns (ok, message). Unconfigured = honest 'not live' gate."""
    feed_url = (config or {}).get("feed_url")
    if not feed_url:
        return False, STUB_MESSAGE
    # A real implementation would HEAD/GET the canton gazette feed here.
    return True, f"Building-permit feed configured: {feed_url}"


def fetch(zip_code: str, config: dict | None = None) -> list[dict]:
    """Return building-permit notices for a ZIP area.

    Stub behavior: no feed wired → return [] (never invented data).
    A live implementation returns dicts like::

        {"address": "...", "zip": "...", "city": "...",
         "owner_name": "", "permit_kind": "renovation",
         "filed_at": "2026-01-30"}
    """
    config = config or {}
    if not config.get("feed_url"):
        return []
    # Live path would parse the canton's open-data gazette response here.
    return []
