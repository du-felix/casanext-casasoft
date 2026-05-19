"""Seed the catalog of integration providers.

These rows drive the Settings → Integrations UI. Adding a new partner = adding
a row here + an adapter file in apps/integrations/adapters/<slug>.py.
"""

from django.db import migrations


def api_key_schema(label="API key"):
    return [{"key": "api_key", "label": label, "type": "password", "required": True}]


def imap_schema():
    return [
        {"key": "host", "label": "IMAP host", "type": "text", "required": True},
        {"key": "port", "label": "Port", "type": "number", "required": True},
        {"key": "username", "label": "Username", "type": "text", "required": True},
        {"key": "password", "label": "Password", "type": "password", "required": True},
        {"key": "smtp_host", "label": "SMTP host", "type": "text", "required": True},
        {"key": "smtp_port", "label": "SMTP port", "type": "number", "required": True},
    ]


PROVIDERS = [
    # AI
    {
        "slug": "infomaniak",
        "name": "Infomaniak AI Tools",
        "kind": "ai",
        "description": "Swiss-hosted LLMs (Mistral, Llama). OpenAI-compatible API.",
        "docs_url": "https://developer.infomaniak.com/docs/api/get/1/ai",
        "requires_api_key": True,
        "config_schema": [
            {"key": "api_key", "label": "API key", "type": "password", "required": True},
            {"key": "product_id", "label": "Product ID", "type": "text", "required": True},
            {"key": "model", "label": "Model", "type": "text", "required": False, "placeholder": "mixtral"},
        ],
        "adapter_status": "ready",
    },
    {
        "slug": "anthropic",
        "name": "Anthropic",
        "kind": "ai",
        "description": "Claude (Opus / Sonnet / Haiku).",
        "docs_url": "https://docs.anthropic.com",
        "requires_api_key": True,
        "config_schema": [
            {"key": "api_key", "label": "API key", "type": "password", "required": True},
            {"key": "model", "label": "Model", "type": "text", "required": False, "placeholder": "claude-haiku-4-5-20251001"},
        ],
        "adapter_status": "ready",
    },
    {
        "slug": "openai",
        "name": "OpenAI",
        "kind": "ai",
        "description": "GPT-4 / GPT-4o / Whisper.",
        "docs_url": "https://platform.openai.com/docs",
        "requires_api_key": True,
        "config_schema": api_key_schema(),
        "adapter_status": "stub",
    },
    # Portals
    {"slug": "immoscout24", "name": "ImmoScout24", "kind": "portal", "description": "CH listing portal — IDX feed.", "requires_api_key": True, "config_schema": api_key_schema("Customer ID / token")},
    {"slug": "homegate", "name": "Homegate", "kind": "portal", "description": "CH listing portal.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "newhome", "name": "Newhome", "kind": "portal", "description": "CH listing portal.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "comparis", "name": "Comparis", "kind": "portal", "description": "CH comparison portal.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "immomig", "name": "ImmoMig", "kind": "portal", "description": "CH/EU multi-portal aggregator.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "anibis", "name": "Anibis", "kind": "portal", "description": "CH classifieds.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "tutti", "name": "Tutti", "kind": "portal", "description": "CH classifieds.", "requires_api_key": True, "config_schema": api_key_schema()},
    # Email
    {"slug": "gmail", "name": "Gmail", "kind": "email", "description": "Google OAuth for inbox sync.", "requires_oauth": True, "config_schema": [{"key": "client_id", "label": "OAuth client ID", "type": "text", "required": True}, {"key": "client_secret", "label": "OAuth client secret", "type": "password", "required": True}]},
    {"slug": "m365", "name": "Microsoft 365", "kind": "email", "description": "Microsoft Graph mail.", "requires_oauth": True, "config_schema": [{"key": "client_id", "label": "OAuth client ID", "type": "text", "required": True}, {"key": "client_secret", "label": "OAuth client secret", "type": "password", "required": True}, {"key": "tenant", "label": "Tenant ID", "type": "text", "required": False}]},
    {"slug": "imap", "name": "IMAP / SMTP", "kind": "email", "description": "Generic mailbox over IMAP+SMTP.", "requires_imap": True, "adapter_status": "ready", "config_schema": imap_schema()},
    # Valuation / photography / e-sign / accounting / tour
    {"slug": "iazi", "name": "IAZI", "kind": "valuation", "description": "CH property valuation API.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "backbone", "name": "Backbone", "kind": "photography", "description": "Real-estate photography booking.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "matterport", "name": "Matterport", "kind": "tour", "description": "3D virtual tours.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "beyonity", "name": "Beyonity", "kind": "tour", "description": "360° property tours.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "skribble", "name": "Skribble", "kind": "esign", "description": "Swiss e-signature platform.", "requires_api_key": True, "config_schema": api_key_schema()},
    {"slug": "bexio", "name": "Bexio", "kind": "accounting", "description": "Swiss SME accounting.", "requires_oauth": True, "config_schema": [{"key": "client_id", "label": "OAuth client ID", "type": "text", "required": True}, {"key": "client_secret", "label": "OAuth client secret", "type": "password", "required": True}]},
    # CRM connectors (Open Integration API — D2). Honest stubs: credential UI +
    # ConnectorMapping + sync scheduler are real; adapter body needs OAuth/app review.
    {"slug": "hubspot", "name": "HubSpot", "kind": "other", "description": "Outbound CRM sync — contacts & deals.", "requires_oauth": True, "config_schema": [{"key": "access_token", "label": "Private-app token", "type": "password", "required": True}]},
    {"slug": "salesforce", "name": "Salesforce", "kind": "other", "description": "Outbound CRM sync — Contact/Lead/Opportunity.", "requires_oauth": True, "config_schema": [{"key": "client_id", "label": "Connected App client ID", "type": "text", "required": True}, {"key": "client_secret", "label": "Client secret", "type": "password", "required": True}, {"key": "instance_url", "label": "Instance URL", "type": "text", "required": True}]},
    {"slug": "dynamics", "name": "Microsoft Dynamics 365", "kind": "other", "description": "Outbound CRM sync — Dataverse contact/lead.", "requires_oauth": True, "config_schema": [{"key": "client_id", "label": "Azure AD client ID", "type": "text", "required": True}, {"key": "client_secret", "label": "Client secret", "type": "password", "required": True}, {"key": "resource_url", "label": "Dataverse URL", "type": "text", "required": True}]},
    {"slug": "zapier", "name": "Zapier", "kind": "other", "description": "Inbound via OpenAPI key + webhooks (real); outbound push stub.", "requires_api_key": True, "config_schema": [{"key": "catch_hook_url", "label": "Catch-hook URL", "type": "text", "required": False}]},
    # Speech-to-text (B3 voice commands). Real adapter ships in apps/integrations/adapters/whisper.py.
    {"slug": "whisper", "name": "Whisper (speech-to-text)", "kind": "ai", "description": "Audio transcription for voice notes / voice commands.", "requires_api_key": True, "adapter_status": "ready", "config_schema": [{"key": "api_key", "label": "API key", "type": "password", "required": True}, {"key": "model", "label": "Model", "type": "text", "required": False, "placeholder": "whisper-1"}]},
    # Social media publishing (C2). Honest stubs: caption + hero-photo pipeline +
    # credential UI + IntegrationGate are real; adapter body needs partner OAuth app review.
    {"slug": "linkedin", "name": "LinkedIn", "kind": "social", "description": "Publish listings to a LinkedIn Company Page.", "requires_oauth": True, "config_schema": [{"key": "organization_urn", "label": "Organization URN", "type": "text", "required": True}, {"key": "access_token", "label": "OAuth access token", "type": "password", "required": True}]},
    {"slug": "instagram", "name": "Instagram", "kind": "social", "description": "Publish image posts to an Instagram Business account.", "requires_oauth": True, "config_schema": [{"key": "ig_user_id", "label": "Instagram Business account ID", "type": "text", "required": True}, {"key": "access_token", "label": "Page access token", "type": "password", "required": True}]},
    {"slug": "facebook", "name": "Facebook", "kind": "social", "description": "Publish photo posts to a Facebook Page.", "requires_oauth": True, "config_schema": [{"key": "page_id", "label": "Facebook Page ID", "type": "text", "required": True}, {"key": "access_token", "label": "Page access token", "type": "password", "required": True}]},
]


def seed(apps, schema_editor):
    IntegrationProvider = apps.get_model("integrations", "IntegrationProvider")
    for p in PROVIDERS:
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
    IntegrationProvider.objects.filter(slug__in=[p["slug"] for p in PROVIDERS]).delete()


class Migration(migrations.Migration):
    dependencies = [("integrations", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
