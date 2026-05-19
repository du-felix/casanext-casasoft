"""Reclassify ImmoScout24/Homegate/Newhome as user-credential portals;
add LinkedIn, Instagram, Facebook as social-kind providers.

E1: The three Swiss portals are now buildable against the public SwissRETS
spec — they move from stub (🔒 partner contract) to ready (⏯ user credential).
Their config_schema gains publisher_id, api_key, gateway_url.

C2: Three social-media providers are seeded as honest stubs — they have
real adapter files that return the truthful "OAuth required" message.

All changes are idempotent (update_or_create / get_or_create).
Do NOT edit 0002_seed_providers — this is the authoritative next migration.
"""

from django.db import migrations


def _swissrets_schema():
    """Credential form shown in Settings → Integrations for each portal."""
    return [
        {
            "key": "publisher_id",
            "label": "Publisher ID",
            "type": "text",
            "required": True,
            "placeholder": "e.g. 12345",
        },
        {
            "key": "api_key",
            "label": "API key / token",
            "type": "password",
            "required": True,
        },
        {
            "key": "gateway_url",
            "label": "Gateway URL (optional override)",
            "type": "text",
            "required": False,
            "placeholder": "Leave blank for the default production endpoint",
        },
    ]


def forwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")

    # ---- E1: reclassify portal adapters ----
    for slug, name, default_gw, description in [
        (
            "immoscout24",
            "ImmoScout24",
            "https://rest.immoscout24.ch/v1",
            "CH listing portal — SwissRETS import gateway. "
            "Sign up as a publisher at immoscout24.ch/partner.",
        ),
        (
            "homegate",
            "Homegate",
            "https://rest.homegate.ch/v1",
            "CH listing portal — SwissRETS import gateway. "
            "Sign up as a publisher at homegate.ch/partner.",
        ),
        (
            "newhome",
            "Newhome",
            "https://api.newhome.ch/v1",
            "CH listing portal — SwissRETS import gateway. "
            "Sign up as a publisher at newhome.ch.",
        ),
    ]:
        schema = _swissrets_schema()
        # Append a note about the default gateway URL
        schema[2]["placeholder"] = f"Default: {default_gw}"
        P.objects.update_or_create(
            slug=slug,
            defaults={
                "name": name,
                "kind": "portal",
                "description": description,
                "requires_api_key": True,
                "requires_oauth": False,
                "config_schema": schema,
                "adapter_status": "ready",
            },
        )

    # ---- C2: seed social providers (honest stubs) ----
    social_providers = [
        {
            "slug": "linkedin",
            "name": "LinkedIn",
            "description": (
                "Post listings to your agency's LinkedIn page. "
                "Requires a LinkedIn Developer App with w_organization_social scope — "
                "partner app review required."
            ),
            "docs_url": "https://developer.linkedin.com/",
            "config_schema": [
                {
                    "key": "client_id",
                    "label": "OAuth client ID",
                    "type": "text",
                    "required": True,
                },
                {
                    "key": "client_secret",
                    "label": "OAuth client secret",
                    "type": "password",
                    "required": True,
                },
            ],
        },
        {
            "slug": "instagram",
            "name": "Instagram",
            "description": (
                "Post listings to your agency's Instagram Business account. "
                "Requires a Meta Developer App with instagram_content_publish scope."
            ),
            "docs_url": "https://developers.facebook.com/docs/instagram-api/",
            "config_schema": [
                {
                    "key": "client_id",
                    "label": "Meta OAuth client ID",
                    "type": "text",
                    "required": True,
                },
                {
                    "key": "client_secret",
                    "label": "Meta OAuth client secret",
                    "type": "password",
                    "required": True,
                },
            ],
        },
        {
            "slug": "facebook",
            "name": "Facebook",
            "description": (
                "Post listings to your agency's Facebook Page. "
                "Requires a Meta Developer App with pages_manage_posts scope."
            ),
            "docs_url": "https://developers.facebook.com/docs/pages-api/",
            "config_schema": [
                {
                    "key": "client_id",
                    "label": "Meta OAuth client ID",
                    "type": "text",
                    "required": True,
                },
                {
                    "key": "client_secret",
                    "label": "Meta OAuth client secret",
                    "type": "password",
                    "required": True,
                },
            ],
        },
    ]

    for sp in social_providers:
        P.objects.update_or_create(
            slug=sp["slug"],
            defaults={
                "name": sp["name"],
                "kind": "social",
                "description": sp["description"],
                "docs_url": sp.get("docs_url", ""),
                "requires_api_key": False,
                "requires_oauth": True,
                "requires_imap": False,
                "config_schema": sp["config_schema"],
                "adapter_status": "stub",
            },
        )


def backwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")
    # Revert portals to original stub/simple-api-key shape
    for slug in ("immoscout24", "homegate", "newhome"):
        P.objects.filter(slug=slug).update(
            adapter_status="stub",
            config_schema=[
                {"key": "api_key", "label": "API key", "type": "password", "required": True}
            ],
        )
    # Remove social providers
    P.objects.filter(slug__in=("linkedin", "instagram", "facebook")).delete()


class Migration(migrations.Migration):
    dependencies = [("integrations", "0004_seed_connector_providers")]
    operations = [migrations.RunPython(forwards, backwards)]
