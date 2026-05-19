"""HubSpot CRM connector adapter stub.

Real implementation requires:
- A HubSpot developer account + private app OAuth token
  (https://developers.hubspot.com/docs/api/private-apps)
- Agency credentials stored in IntegrationCredential.config_json:
  {"access_token": "pat-na1-..."}

This stub returns an honest not-implemented response so the UI can gate
the feature correctly without pretending a sync happened.
"""


def test(config: dict) -> tuple[bool, str]:
    """OAuth / developer contract required — no live call is made."""
    return (
        False,
        "HubSpot adapter not implemented — OAuth app review and a HubSpot "
        "developer account are required. Credentials saved; wiring is one "
        "adapter file away.",
    )


def sync(config: dict, since=None) -> tuple[bool, str]:
    """Push/pull contacts between Casanext and HubSpot.

    Not implemented. When wired, this should:
    1. Fetch contacts updated since *since* from HubSpot /crm/v3/objects/contacts
    2. Upsert them into apps.contacts.Contact (match by email)
    3. Push Casanext contacts updated since *since* to HubSpot (PATCH or POST)
    4. Use ConnectorMapping.field_map for field translation
    """
    return False, "HubSpot sync not implemented — OAuth/contract required."
