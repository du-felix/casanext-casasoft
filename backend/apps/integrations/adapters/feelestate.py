"""FeelEstate media/photography adapter — honest stub.

FeelEstate (feelestate.ch) provides real-estate photography, video, and
virtual staging services for Swiss brokers. A partner contract + API
credentials are required to activate this integration.

Provider-specific contract:
    book_shoot(config, property_obj) → dict  — create a media order
    fetch_assets(config, order_id) → list[dict]  — retrieve delivered assets

When a FeelEstate API key is available, implement against their REST API
(docs: https://www.feelestate.ch/).
"""

from apps.integrations.adapters._stub import make_stub_test

test = make_stub_test("FeelEstate")


def book_shoot(config: dict, property_obj) -> dict:
    """Book a photography/media shoot for a property.

    Requires: config["api_key"] — FeelEstate API key from partner agreement.
    Returns: dict with at least {"order_id": str, "status": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "FeelEstate: partner contract required — add an API key in Settings → "
        "Integrations and implement book_shoot against the FeelEstate API."
    )


def fetch_assets(config: dict, order_id: str) -> list[dict]:
    """Retrieve delivered media assets for a completed order.

    Requires: config["api_key"], order_id from book_shoot().
    Returns: list of dicts with at least {"url": str, "kind": str, "filename": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "FeelEstate: partner contract required — implement fetch_assets against "
        "the FeelEstate API."
    )
