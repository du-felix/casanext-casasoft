"""Microsoft Dynamics 365 connector adapter — honest stub.

Contract: `test(config) -> (ok, message)`, `sync(config, since) -> dict`.

Dynamics 365 Sales exposes the Dataverse Web API (OData v4), authenticated
via Azure AD app registration + tenant admin consent — a per-customer
contract. Until the Azure AD app + token flow is wired, both functions
return the honest "not implemented" message. Credential storage,
`ConnectorMapping` and the sync scheduler entry point are real.

When wired: Casanext Contact ↔ Dataverse `contact`, Lead ↔ `lead`/
`opportunity`; delta with `modifiedon gt <since>`, upsert via an alternate
key declared in `ConnectorMapping.field_map`.
"""

from ._stub import make_stub_test

test = make_stub_test("Microsoft Dynamics 365")


def sync(config: dict, since=None) -> dict:
    raise NotImplementedError(
        "Dynamics 365 adapter not implemented — Azure AD app / partner contract "
        "required. Mapping + scheduler are real; wiring is this one file."
    )
