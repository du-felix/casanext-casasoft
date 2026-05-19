"""Initial migration for apps.website (D1 GEO/LLM-friendly agency sites)."""

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("agencies", "0002_agency_ai_provider_slug"),
    ]

    operations = [
        migrations.CreateModel(
            name="WebsiteConfig",
            fields=[
                (
                    "agency",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE,
                        primary_key=True,
                        related_name="website_config",
                        serialize=False,
                        to="agencies.agency",
                    ),
                ),
                (
                    "is_public",
                    models.BooleanField(
                        default=False,
                        help_text="Toggle the public agency website on or off.",
                    ),
                ),
                (
                    "custom_domain",
                    models.CharField(
                        blank=True,
                        help_text=(
                            "Optional: the agency's custom domain (e.g. 'meinbuero.ch'). "
                            "DNS setup and TLS provisioning are out of scope — document DNS CNAME here "
                            "and note that custom-domain TLS requires a reverse-proxy / Caddy step."
                        ),
                        max_length=200,
                    ),
                ),
                (
                    "tagline",
                    models.CharField(
                        blank=True,
                        help_text="Short tagline shown on the agency landing page hero.",
                        max_length=300,
                    ),
                ),
                (
                    "faq_json",
                    models.JSONField(
                        blank=True,
                        default=list,
                        help_text=(
                            "List of {question, answer} objects for the FAQ block on the landing page. "
                            "Rendered as structured JSON-LD FAQPage schema for GEO/LLM crawlers."
                        ),
                    ),
                ),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "verbose_name": "Website config",
                "verbose_name_plural": "Website configs",
            },
        ),
        migrations.CreateModel(
            name="WebsitePageCache",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                    ),
                ),
                (
                    "agency",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="page_cache",
                        to="agencies.agency",
                    ),
                ),
                (
                    "path",
                    models.CharField(
                        help_text=(
                            "URL path relative to the site root, e.g. /a/mueller-immobilien/listing/42/"
                        ),
                        max_length=500,
                    ),
                ),
                (
                    "summary",
                    models.TextField(
                        blank=True,
                        help_text=(
                            "One-paragraph factual summary used in /llms.txt and as a neighborhood-prose fallback."
                        ),
                    ),
                ),
                (
                    "prose_json",
                    models.JSONField(
                        blank=True,
                        help_text=(
                            "AI-generated prose keyed by persona, e.g. {neutral: '...'}. "
                            "When NULL the listing's description field is used. "
                            "AI neighborhood prose is a SEPARATE team's job — see D1 spec."
                        ),
                        null=True,
                    ),
                ),
                (
                    "html_snapshot",
                    models.TextField(
                        blank=True,
                        help_text=(
                            "Optional cached HTML snapshot. Not served directly — used for warm-up logging only."
                        ),
                    ),
                ),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "ordering": ["-updated_at"],
            },
        ),
        migrations.AlterUniqueTogether(
            name="websitepagecache",
            unique_together={("agency", "path")},
        ),
        migrations.AddIndex(
            model_name="websitepagecache",
            index=models.Index(fields=["agency", "path"], name="website_web_agency__6e3357_idx"),
        ),
    ]
