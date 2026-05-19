"""eMonitor digital-rental portal adapter — honest stub.

eMonitor (emonitor.ch) is a Swiss digital rental platform that connects
landlords, brokers, and prospective tenants. A partner contract + API
credentials are required to activate this integration.

Provider-specific contract:
    publish(config, property_obj) → dict   — list a rental property
    unpublish(config, publication) → None  — delist a rental property
    fetch_leads(config, external_id) → list[dict]  — retrieve tenant enquiries

When an eMonitor API key is available, implement against their REST API
(docs: https://www.emonitor.ch/).
"""

from apps.integrations.adapters._stub import make_stub_test

test = make_stub_test("eMonitor")


def publish(config: dict, property_obj) -> dict:
    """Publish a rental listing to eMonitor.

    Requires: config["api_key"] — eMonitor API key from partner agreement.
    Returns: dict with at least {"external_id": str, "external_url": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "eMonitor: partner contract required — add an API key in Settings → "
        "Integrations and implement publish against the eMonitor REST API."
    )


def unpublish(config: dict, publication) -> None:
    """Remove a rental listing from eMonitor.

    Requires: config["api_key"], publication.external_id from publish().

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "eMonitor: partner contract required — implement unpublish against the "
        "eMonitor REST API."
    )


def fetch_leads(config: dict, external_id: str) -> list[dict]:
    """Retrieve tenant enquiries for a listed property.

    Requires: config["api_key"], external_id from publish().
    Returns: list of dicts with at least {"name": str, "email": str, "message": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "eMonitor: partner contract required — implement fetch_leads against the "
        "eMonitor REST API."
    )
