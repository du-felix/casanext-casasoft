"""Beyonity 3D / virtual-tour adapter — honest stub.

Beyonity (beyonity.com) delivers 360° interactive property tours and 3D
visualisations for new-construction projects. A partner contract + API
credentials are required to activate this integration.

Provider-specific contract:
    create_tour(config, property_obj) → dict  — commission a new tour
    get_tour(config, tour_id) → dict  — fetch tour metadata and embed URL

When a Beyonity API key is available, implement against their REST API
(docs: https://developer.beyonity.com/).
"""

from apps.integrations.adapters._stub import make_stub_test

test = make_stub_test("Beyonity")


def create_tour(config: dict, property_obj) -> dict:
    """Commission a new 360°/3D tour for a property.

    Requires: config["api_key"] — Beyonity API key from partner agreement.
    Returns: dict with at least {"tour_id": str, "status": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "Beyonity: partner contract required — add an API key in Settings → "
        "Integrations and implement create_tour against the Beyonity REST API."
    )


def get_tour(config: dict, tour_id: str) -> dict:
    """Fetch metadata and embed URL for an existing tour.

    Requires: config["api_key"], tour_id from create_tour().
    Returns: dict with at least {"tour_id": str, "embed_url": str, "status": str}.

    Not yet implemented — partner contract required.
    """
    raise NotImplementedError(
        "Beyonity: partner contract required — implement get_tour against the "
        "Beyonity REST API."
    )
