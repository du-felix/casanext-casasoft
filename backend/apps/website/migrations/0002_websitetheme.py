"""G3 — add WebsiteTheme for themeable agency public sites."""

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("website", "0001_initial"),
        ("agencies", "0002_agency_ai_provider_slug"),
    ]

    operations = [
        migrations.CreateModel(
            name="WebsiteTheme",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("accent", models.CharField(blank=True, default="", max_length=20)),
                (
                    "palette_json",
                    models.JSONField(
                        blank=True,
                        default=dict,
                        help_text="Extra design tokens (future use). Currently unused.",
                    ),
                ),
                (
                    "font",
                    models.CharField(
                        choices=[
                            ("geist", "Geist (default)"),
                            ("inter", "Inter"),
                            ("dm_sans", "DM Sans"),
                            ("lato", "Lato"),
                            ("open_sans", "Open Sans"),
                        ],
                        default="geist",
                        max_length=40,
                    ),
                ),
                (
                    "layout",
                    models.CharField(
                        choices=[
                            ("grid", "Listing grid"),
                            ("masonry", "Masonry"),
                            ("map_split", "Map + list split"),
                        ],
                        default="grid",
                        max_length=40,
                    ),
                ),
                (
                    "hero_copy",
                    models.CharField(
                        blank=True,
                        default="",
                        help_text="Short headline shown on the agency landing page.",
                        max_length=300,
                    ),
                ),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "agency",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="website_theme",
                        to="agencies.agency",
                    ),
                ),
            ],
            options={
                "verbose_name": "Website theme",
                "verbose_name_plural": "Website themes",
            },
        ),
    ]
