"""Salesforce connector adapter — honest stub.

Contract: `test(config) -> (ok, message)`, `sync(config, since) -> dict`.

Salesforce exposes a full REST/SOQL API, but production access needs a
Connected App (OAuth 2.0 web-server / JWT-bearer flow) and per-org admin
consent — i.e. a customer contract per tenant. Until that OAuth app is
registered and the JWT flow wired, both functions return the honest "not
implemented" message. The credential storage, `ConnectorMapping` and the
sync scheduler entry point are real.

When wired: Casanext Contact ↔ Salesforce Contact/Lead, Casanext Lead ↔
Opportunity; query with SOQL `SystemModstamp > :since`, upsert by an
External Id field defined in `ConnectorMapping.field_map`.
"""

from ._stub import make_stub_test

test = make_stub_test("Salesforce")


def sync(config: dict, since=None) -> dict:
    raise NotImplementedError(
        "Salesforce adapter not implemented — Connected App / partner contract "
        "required. Mapping + scheduler are real; wiring is this one file."
    )
