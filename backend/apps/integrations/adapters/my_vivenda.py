"""myVivenda 360° media adapter — honest stub.

myVivenda (myvivenda.com) delivers 360° property photography and virtual tour
packages for the Swiss/European market. A partner contract + API credentials
are required to activate this integration.

Provider-specific contract:
    create_tour(config, property_obj) → dict  — commission a 360° media package
    get_tour(config, tour_id) → dict  — fetch tour status and embed URL

When a myVivenda API key is available, implement against their REST API
(docs: https://www.myvivenda.com/).
"""

from apps.integrations.adapters._stub import make_stub_test

test = make_stub_test("myVivenda")


def create_tour(config: dict, property_obj) -> dict:
    """Commission a 360° media package for a property.

    Requires: config["api_key"] — myVivenda API key from partner agreement.
    Returns: dict with at least {"tour_id": str, "status": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "myVivenda: partner contract required — add an API key in Settings → "
        "Integrations and implement create_tour against the myVivenda API."
    )


def get_tour(config: dict, tour_id: str) -> dict:
    """Fetch status and embed URL for an existing 360° tour.

    Requires: config["api_key"], tour_id from create_tour().
    Returns: dict with at least {"tour_id": str, "embed_url": str, "status": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "myVivenda: partner contract required — implement get_tour against the "
        "myVivenda API."
    )
