# Generated for G1 — Data Gateway: GatewayChannel model + REM provider seed.

from django.db import migrations, models
import django.db.models.deletion


def seed_rem(apps, schema_editor):
    IntegrationProvider = apps.get_model("integrations", "IntegrationProvider")
    IntegrationProvider.objects.get_or_create(
        slug="rem",
        defaults={
            "name": "REM / ERP Import",
            "kind": "gateway",
            "description": (
                "Inbound listing import from property-management systems "
                "(REM/ERP). Deduplicates by external_id. "
                "Partner contract required for a live endpoint."
            ),
            "docs_url": "",
            "requires_api_key": True,
            "requires_oauth": False,
            "requires_imap": False,
            "config_schema": [
                {
                    "key": "endpoint_url",
                    "label": "REM endpoint URL",
                    "type": "text",
                    "required": True,
                    "placeholder": "https://rem.example.com/api/export",
                },
                {
                    "key": "api_key",
                    "label": "API key / token",
                    "type": "password",
                    "required": False,
                },
            ],
            "adapter_status": "stub",
        },
    )


def unseed_rem(apps, schema_editor):
    IntegrationProvider = apps.get_model("integrations", "IntegrationProvider")
    IntegrationProvider.objects.filter(slug="rem").delete()


class Migration(migrations.Migration):

    dependencies = [
        ("integrations", "0006_alter_integrationprovider_kind"),
        ("agencies", "0001_initial"),
    ]

    operations = [
        # 1. Expand the kind choices to include 'gateway'
        migrations.AlterField(
            model_name="integrationprovider",
            name="kind",
            field=models.CharField(
                choices=[
                    ("portal", "Listing portal"),
                    ("email", "Email"),
                    ("ai", "AI / LLM"),
                    ("valuation", "Valuation"),
                    ("photography", "Photography"),
                    ("esign", "E-signature"),
                    ("accounting", "Accounting"),
                    ("tour", "Virtual tour"),
                    ("social", "Social media"),
                    ("connector", "CRM connector"),
                    ("gateway", "Data gateway"),
                    ("other", "Other"),
                ],
                max_length=20,
            ),
        ),
        # 2. Create the GatewayChannel model
        migrations.CreateModel(
            name="GatewayChannel",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                (
                    "agency",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="gateway_channels",
                        to="agencies.agency",
                    ),
                ),
                (
                    "kind",
                    models.CharField(
                        choices=[
                            ("portal", "Portal (outbound push)"),
                            ("feed", "Feed (outbound pull URL)"),
                            ("rem", "REM / ERP (inbound import)"),
                        ],
                        max_length=10,
                    ),
                ),
                ("slug", models.SlugField(max_length=80)),
                ("label", models.CharField(blank=True, max_length=120)),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("active", "Active"),
                            ("paused", "Paused"),
                            ("error", "Error"),
                            ("pending", "Pending"),
                        ],
                        default="pending",
                        max_length=10,
                    ),
                ),
                ("last_sync_at", models.DateTimeField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={
                "ordering": ["kind", "slug"],
                "unique_together": {("agency", "kind", "slug")},
            },
        ),
        # 3. Seed the REM provider
        migrations.RunPython(seed_rem, unseed_rem),
    ]
