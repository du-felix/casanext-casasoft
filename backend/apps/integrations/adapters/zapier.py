"""Zapier connector adapter — honest stub.

Contract: `test(config) -> (ok, message)`, `sync(config, since) -> dict`.

Note: Zapier integration is mostly *inbound* — a Zapier app is authored
against our public OpenAPI surface (`/api/v1/openapi.json`, served by
`apps/openapi/v1.py`) using API-key auth, and Zapier subscribes to our
webhooks (`apps/openapi/events.py`). That path is fully real today.

This adapter exists for the *outbound* direction (Casanext-initiated
pushes to a customer's Zapier-hosted catch hook). It stays a stub because
publishing an official Zapier app requires Zapier's app-review process; a
customer can already wire a raw webhook themselves via Settings → Developer.
"""

from ._stub import make_stub_test

test = make_stub_test("Zapier")


def sync(config: dict, since=None) -> dict:
    raise NotImplementedError(
        "Zapier outbound adapter not implemented — Zapier app review required. "
        "Inbound (OpenAPI key auth + webhooks) is fully real today; this is the "
        "Casanext-initiated push direction only."
    )
