"""Salesforce CRM connector adapter stub.

Real implementation requires:
- A Salesforce Connected App with OAuth 2.0
  (https://help.salesforce.com/s/articleView?id=sf.connected_app_overview.htm)
- Agency credentials: {"client_id", "client_secret", "refresh_token", "instance_url"}

This stub returns an honest not-implemented response.
"""


def test(config: dict) -> tuple[bool, str]:
    """OAuth / connected app required — no live call is made."""
    return (
        False,
        "Salesforce adapter not implemented — a Connected App with OAuth 2.0 "
        "is required. Credentials saved; wiring is one adapter file away.",
    )


def sync(config: dict, since=None) -> tuple[bool, str]:
    """Bi-directional sync with Salesforce Contacts / Opportunities.

    Not implemented. When wired, this should:
    1. Authenticate with OAuth 2.0 refresh_token flow
    2. Query Contacts/Opportunities updated since *since* via SOQL
    3. Upsert into apps.contacts.Contact / apps.leads.Lead
    4. Push Casanext records back via the REST API
    5. Use ConnectorMapping.field_map for field translation
    """
    return False, "Salesforce sync not implemented — OAuth/contract required."
