"""Backbone photography/media adapter — honest stub.

Backbone (backbone.ch) provides real-estate photography booking and delivery.
A partner contract + API credentials are required to activate this integration.

Provider-specific contract:
    book_shoot(config, property_obj) → dict  — create a shoot order
    fetch_assets(config, order_id) → list[dict]  — retrieve delivered media

When a real Backbone API key is available, implement `book_shoot` and
`fetch_assets` against their REST API (docs: https://developer.backbone.ch/).
"""

from apps.integrations.adapters._stub import make_stub_test

test = make_stub_test("Backbone")


def book_shoot(config: dict, property_obj) -> dict:
    """Book a photography shoot for a property.

    Requires: config["api_key"] — Backbone API key from partner agreement.
    Returns: dict with at least {"order_id": str, "status": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "Backbone: partner contract required — add an API key in Settings → "
        "Integrations and implement book_shoot against the Backbone REST API."
    )


def fetch_assets(config: dict, order_id: str) -> list[dict]:
    """Retrieve delivered media assets for a completed shoot order.

    Requires: config["api_key"], order_id from book_shoot().
    Returns: list of dicts with at least {"url": str, "kind": str, "filename": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "Backbone: partner contract required — implement fetch_assets against "
        "the Backbone REST API."
    )
