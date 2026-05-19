"""G6: Seed suite-integration providers + promote IAZI to real-adapter shape.

New rows: FeelEstate (photography), myVivenda (tour), eMonitor (portal),
Flatfox (portal). All ship as honest stubs — partner contract required.

IAZI already exists (seeded in 0002); this migration updates its config_schema
to expose the optional client_id / endpoint fields and sets
adapter_status="ready" because adapters/iazi.py now has a real (honest-gated)
test() + valuate().

Backbone and Beyonity were also seeded in 0002 — no change needed; their
new adapter files add provider-specific callables without touching the DB row.

All changes are idempotent (update_or_create / filter.update).
"""

from django.db import migrations


NEW_PROVIDERS = [
    {
        "slug": "feelestate",
        "name": "FeelEstate",
        "kind": "photography",
        "description": (
            "Swiss real-estate photography, video, and virtual staging. "
            "Partner contract required."
        ),
        "docs_url": "https://www.feelestate.ch/",
        "requires_api_key": True,
        "requires_oauth": False,
        "config_schema": [
            {
                "key": "api_key",
                "label": "API key",
                "type": "password",
                "required": True,
            },
        ],
        "adapter_status": "stub",
    },
    {
        "slug": "my_vivenda",
        "name": "myVivenda",
        "kind": "tour",
        "description": (
            "360° property photography and virtual tour packages for the "
            "Swiss/European market. Partner contract required."
        ),
        "docs_url": "https://www.myvivenda.com/",
        "requires_api_key": True,
        "requires_oauth": False,
        "config_schema": [
            {
                "key": "api_key",
                "label": "API key",
                "type": "password",
                "required": True,
            },
        ],
        "adapter_status": "stub",
    },
    {
        "slug": "emonitor",
        "name": "eMonitor",
        "kind": "portal",
        "description": (
            "Swiss digital rental platform — advertise rental properties and "
            "receive tenant enquiries. Partner contract required."
        ),
        "docs_url": "https://www.emonitor.ch/",
        "requires_api_key": True,
        "requires_oauth": False,
        "config_schema": [
            {
                "key": "api_key",
                "label": "API key",
                "type": "password",
                "required": True,
            },
        ],
        "adapter_status": "stub",
    },
    {
        "slug": "flatfox",
        "name": "Flatfox",
        "kind": "portal",
        "description": (
            "Swiss digital rental platform for brokers and landlords. "
            "Partner API at flatfox.ch/api/v1/. Partner contract required."
        ),
        "docs_url": "https://flatfox.ch/api/v1/",
        "requires_api_key": True,
        "requires_oauth": False,
        "config_schema": [
            {
                "key": "api_key",
                "label": "API key",
                "type": "password",
                "required": True,
            },
        ],
        "adapter_status": "stub",
    },
]

# IAZI: promote to real-adapter shape (adapter_status → ready, richer config_schema)
IAZI_UPDATE = {
    "adapter_status": "ready",
    "description": (
        "IAZI automated property valuation (AVM) for Swiss residential and "
        "commercial real estate. API key required — sign up at iazi.ch."
    ),
    "docs_url": "https://www.iazi.ch/en/products/casavalue/",
    "requires_api_key": True,
    "config_schema": [
        {
            "key": "api_key",
            "label": "API key",
            "type": "password",
            "required": True,
        },
        {
            "key": "client_id",
            "label": "Client ID (optional)",
            "type": "text",
            "required": False,
            "placeholder": "Provided by IAZI alongside the API key",
        },
        {
            "key": "endpoint",
            "label": "API endpoint (optional override)",
            "type": "text",
            "required": False,
            "placeholder": "Default: https://api.iazi.ch/v1",
        },
    ],
}


def forwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")

    # Seed new providers
    for p in NEW_PROVIDERS:
        P.objects.update_or_create(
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

    # Promote IAZI to ready
    P.objects.filter(slug="iazi").update(**IAZI_UPDATE)


def backwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")
    P.objects.filter(slug__in=[p["slug"] for p in NEW_PROVIDERS]).delete()
    # Revert IAZI to stub with minimal schema
    P.objects.filter(slug="iazi").update(
        adapter_status="stub",
        config_schema=[
            {"key": "api_key", "label": "API key", "type": "password", "required": True}
        ],
    )


class Migration(migrations.Migration):
    dependencies = [("integrations", "0007_gatewaychannel_rem_provider")]
    operations = [migrations.RunPython(forwards, backwards)]
