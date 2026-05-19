"""HubSpot connector adapter — honest stub.

Contract (same shape as the portal adapters):
- `test(config) -> (ok, message)`
- `sync(config, since) -> dict`  — push/pull contacts & deals

HubSpot has a public REST API + a private-app token model, so the live
implementation is buildable without a B2B contract — it needs an OAuth app
review (for the public app) or a customer-supplied private-app token, plus
property mapping. Until that app + token flow is wired, both functions
return the honest "not implemented" message; the credential UI, the
`ConnectorMapping` field-mapping model and the sync scheduler entry point
in `apps/openapi/api.py` are all real.

When wired: map Casanext Contact ↔ HubSpot Contact and Lead ↔ HubSpot Deal
using `ConnectorMapping.field_map`, page with the HubSpot search API since
`since`, and dedupe by email / a stored remote id.
"""

from ._stub import make_stub_test

test = make_stub_test("HubSpot")


def sync(config: dict, since=None) -> dict:
    raise NotImplementedError(
        "HubSpot adapter not implemented — partner/app review required. "
        "Mapping + scheduler are real; wiring is this one file."
    )
