"""REM (Real Estate Management / ERP) inbound adapter — honest stub.

REM systems (e.g. W&W Immo Informatik, Rimo, EstateOffice) export vacancy
and listing data in proprietary XML/JSON formats. A standardised inbound
channel requires either:
  - A direct API contract with the REM vendor, or
  - A published import spec from the agency's specific ERP.

Until a concrete REM endpoint is supplied this adapter returns the honest
"partner contract required" state.  The import pipeline scaffold below is
REAL: once a partner credential + endpoint lands, swap the stub body for a
real HTTP call and the rest of the pipeline (dedupe, field mapping, upsert)
works unchanged.
"""

from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Adapter contract
# ---------------------------------------------------------------------------


def test(config: dict) -> tuple[bool, str]:
    """REM connection test — honest stub.

    Returns False with a clear explanation until a partner endpoint is
    configured.  This is the intentional, honesty-first pattern: a real
    test() will validate the REM endpoint's credentials; this one
    communicates why live calls aren't happening yet.
    """
    return (
        False,
        "REM adapter not implemented — partner contract required. "
        "Credentials can be saved for pre-staging; live import activates "
        "once a REM vendor endpoint and field mapping are configured.",
    )


def import_listings(config: dict, payload: dict) -> dict[str, Any]:
    """Ingest a REM vacancy/listing payload into Casanext.

    NOT IMPLEMENTED — returns an honest error.

    When implemented, this function should:
    1. Parse the REM-specific JSON/XML payload (``payload["raw"]`` or
       ``payload["listings"]``).
    2. Map REM fields → Casanext ``Property`` fields.
    3. For each record:
       a. Look up ``Property.objects.filter(external_id=rem_id, agency_id=agency_id).first()``
       b. If found → update changed fields.
       c. If not found → create a new ``Property`` row with ``external_id=rem_id``.
    4. Return ``{"imported": n, "updated": n, "skipped": n, "errors": [...]}``.

    Deduplication key: ``(agency_id, external_id)`` — external_id is the
    REM system's own identifier, stored on ``Property.external_id``.
    """
    raise NotImplementedError(
        "REM import_listings not implemented — partner contract required. "
        "Provide a REM vendor endpoint + credentials in IntegrationCredential "
        "and implement the field mapping in this function."
    )
