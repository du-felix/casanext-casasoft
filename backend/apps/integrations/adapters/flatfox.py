"""Flatfox digital-rental portal adapter — honest stub.

Flatfox (flatfox.ch) is a Swiss digital rental platform used by brokers and
private landlords to advertise rental properties and manage tenant applications.
A partner contract + API credentials are required to activate this integration.

Provider-specific contract:
    publish(config, property_obj) → dict   — create a rental listing
    unpublish(config, publication) → None  — delete a rental listing
    fetch_applications(config, external_id) → list[dict]  — retrieve applications

Flatfox has a documented partner API; see https://flatfox.ch/api/v1/ for reference.
"""

from apps.integrations.adapters._stub import make_stub_test

test = make_stub_test("Flatfox")


def publish(config: dict, property_obj) -> dict:
    """Create a rental listing on Flatfox.

    Requires: config["api_key"] — Flatfox partner API key.
    Returns: dict with at least {"external_id": str, "external_url": str}.

    Reference: https://flatfox.ch/api/v1/#flat

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "Flatfox: partner contract required — add an API key in Settings → "
        "Integrations and implement publish against the Flatfox partner API "
        "(https://flatfox.ch/api/v1/)."
    )


def unpublish(config: dict, publication) -> None:
    """Delete a rental listing from Flatfox.

    Requires: config["api_key"], publication.external_id from publish().

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "Flatfox: partner contract required — implement unpublish against the "
        "Flatfox partner API."
    )


def fetch_applications(config: dict, external_id: str) -> list[dict]:
    """Retrieve tenant applications for a Flatfox listing.

    Requires: config["api_key"], external_id from publish().
    Returns: list of dicts with at least {"name": str, "email": str, "message": str}.

    Reference: https://flatfox.ch/api/v1/#application

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "Flatfox: partner contract required — implement fetch_applications against "
        "the Flatfox partner API."
    )
