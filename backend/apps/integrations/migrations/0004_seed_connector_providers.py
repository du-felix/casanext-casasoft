"""Seed CRM connector providers into the IntegrationProvider catalog.

Connectors: HubSpot, Salesforce, Dynamics 365, Zapier.
All ship as honest stubs (OAuth / partner contract required).
The UI surfaces them in Integrations → kind=connector.
"""

from django.db import migrations


CONNECTOR_PROVIDERS = [
    {
        "slug": "hubspot",
        "name": "HubSpot",
        "kind": "connector",
        "description": "Bi-directional contact/deal sync with HubSpot CRM.",
        "docs_url": "https://developers.hubspot.com/docs/api/private-apps",
        "requires_oauth": True,
        "config_schema": [
            {"key": "access_token", "label": "Private app access token", "type": "password", "required": True},
        ],
        "adapter_status": "stub",
    },
    {
        "slug": "salesforce",
        "name": "Salesforce",
        "kind": "connector",
        "description": "Bi-directional contact/opportunity sync with Salesforce CRM.",
        "docs_url": "https://help.salesforce.com/s/articleView?id=sf.connected_app_overview.htm",
        "requires_oauth": True,
        "config_schema": [
            {"key": "client_id", "label": "Connected App client ID", "type": "text", "required": True},
            {"key": "client_secret", "label": "Client secret", "type": "password", "required": True},
            {"key": "refresh_token", "label": "OAuth refresh token", "type": "password", "required": True},
            {"key": "instance_url", "label": "Instance URL", "type": "text", "required": True,
             "placeholder": "https://yourorg.salesforce.com"},
        ],
        "adapter_status": "stub",
    },
    {
        "slug": "dynamics",
        "name": "Microsoft Dynamics 365",
        "kind": "connector",
        "description": "Bi-directional contact/lead sync with Dynamics 365 CRM.",
        "docs_url": "https://learn.microsoft.com/en-us/power-apps/developer/data-platform/authenticate-oauth",
        "requires_oauth": True,
        "config_schema": [
            {"key": "tenant_id", "label": "Azure AD Tenant ID", "type": "text", "required": True},
            {"key": "client_id", "label": "App (client) ID", "type": "text", "required": True},
            {"key": "client_secret", "label": "Client secret", "type": "password", "required": True},
            {"key": "resource_url", "label": "Dynamics resource URL", "type": "text", "required": True,
             "placeholder": "https://yourorg.crm4.dynamics.com"},
        ],
        "adapter_status": "stub",
    },
    {
        "slug": "zapier",
        "name": "Zapier",
        "kind": "connector",
        "description": (
            "Connect Casanext to 6,000+ apps via Zapier. "
            "Use the Open Integration API (Settings → Developer) with "
            "'Webhooks by Zapier' for trigger-based automation. "
            "A native Zapier app (requires app review) is a planned stub."
        ),
        "docs_url": "https://platform.zapier.com/build/getting-started",
        "requires_api_key": False,
        "requires_oauth": False,
        "config_schema": [],
        "adapter_status": "stub",
    },
]


def seed(apps, schema_editor):
    IntegrationProvider = apps.get_model("integrations", "IntegrationProvider")
    for p in CONNECTOR_PROVIDERS:
        IntegrationProvider.objects.update_or_create(
            slug=p["slug"],
            defaults={
                "name": p["name"],
                "kind": p["kind"],
                "description": p.get("description", ""),
                "docs_url": p.get("docs_url", ""),
                "requires_api_key": p.get("requires_api_key", False),
                "requires_oauth": p.get("requires_oauth", False),
                "requires_imap": p.get("requires_imap", False),
                "config_schema": p.get("config_schema", []),
                "adapter_status": p.get("adapter_status", "stub"),
            },
        )


def unseed(apps, schema_editor):
    IntegrationProvider = apps.get_model("integrations", "IntegrationProvider")
    IntegrationProvider.objects.filter(
        slug__in=[p["slug"] for p in CONNECTOR_PROVIDERS]
    ).delete()


class Migration(migrations.Migration):
    dependencies = [("integrations", "0003_anthropic_ready")]
    operations = [migrations.RunPython(seed, unseed)]
