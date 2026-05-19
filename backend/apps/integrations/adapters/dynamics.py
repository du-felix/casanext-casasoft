"""Microsoft Dynamics 365 CRM connector adapter stub.

Real implementation requires:
- An Azure AD app registration with Dynamics 365 API permissions
  (https://learn.microsoft.com/en-us/power-apps/developer/data-platform/authenticate-oauth)
- Agency credentials:
  {"tenant_id", "client_id", "client_secret", "resource_url"}

This stub returns an honest not-implemented response.
"""


def test(config: dict) -> tuple[bool, str]:
    """Azure AD OAuth / Dynamics environment required — no live call is made."""
    return (
        False,
        "Dynamics 365 adapter not implemented — an Azure AD app registration "
        "with Dynamics API permissions is required. Credentials saved; wiring "
        "is one adapter file away.",
    )


def sync(config: dict, since=None) -> tuple[bool, str]:
    """Bi-directional sync with Dynamics 365 Contacts / Leads.

    Not implemented. When wired, this should:
    1. Authenticate via MSAL with client_credentials or refresh_token
    2. Query accounts/contacts/leads updated since *since* via OData
    3. Upsert into Casanext models
    4. Push back via PATCH on the Dynamics Web API
    5. Use ConnectorMapping.field_map for field translation
    """
    return False, "Dynamics 365 sync not implemented — Azure AD OAuth required."
