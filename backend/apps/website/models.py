"""Models for the public agency website feature (D1/G3)."""

from django.db import models


class WebsiteConfig(models.Model):
    """Per-agency public website toggle and settings.

    Lives in apps.website rather than apps.agencies to keep the website
    concern encapsulated — no changes to the agencies migration history.
    One row per agency (OneToOneField ensures uniqueness).
    """

    agency = models.OneToOneField(
        "agencies.Agency",
        on_delete=models.CASCADE,
        related_name="website_config",
        primary_key=True,
    )
    is_public = models.BooleanField(
        default=False,
        help_text="Toggle the public agency website on or off.",
    )
    custom_domain = models.CharField(
        max_length=200,
        blank=True,
        help_text=(
            "Optional: the agency's custom domain (e.g. 'meinbuero.ch'). "
            "DNS setup and TLS provisioning are out of scope — document DNS CNAME here "
            "and note that custom-domain TLS requires a reverse-proxy / Caddy step."
        ),
    )
    tagline = models.CharField(
        max_length=300,
        blank=True,
        help_text="Short tagline shown on the agency landing page hero.",
    )
    faq_json = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "List of {question, answer} objects for the FAQ block on the landing page. "
            "Rendered as structured JSON-LD FAQPage schema for GEO/LLM crawlers."
        ),
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Website config"
        verbose_name_plural = "Website configs"

    def __str__(self) -> str:
        return f"Website config for {self.agency_id}"


class WebsitePageCache(models.Model):
    """Cache of rendered page summaries for LLM crawlers.

    The 'summary' column holds a concise factual description used for the
    /llms.txt endpoint and the neighborhood-prose fallback on listing pages.

    NOTE: No LLM calls are made in the cache-warming command (warm_website_cache).
    The summary is assembled purely from structured DB fields.
    The seam for future AI-prose enrichment (C1 SMART_LISTING style) is the
    'prose_json' column; when it is populated the listing template uses it;
    when it is NULL the listing's own description field is used as-is.
    """

    agency = models.ForeignKey(
        "agencies.Agency",
        on_delete=models.CASCADE,
        related_name="page_cache",
    )
    path = models.CharField(
        max_length=500,
        help_text="URL path relative to the site root, e.g. /a/mueller-immobilien/listing/42/",
    )
    summary = models.TextField(
        blank=True,
        help_text="One-paragraph factual summary used in /llms.txt and as a neighborhood-prose fallback.",
    )
    prose_json = models.JSONField(
        null=True,
        blank=True,
        help_text=(
            "AI-generated prose keyed by persona, e.g. {neutral: '...'}. "
            "When NULL the listing's description field is used. "
            "AI neighborhood prose is a SEPARATE team's job — see D1 spec."
        ),
    )
    html_snapshot = models.TextField(
        blank=True,
        help_text="Optional cached HTML snapshot. Not served directly — used for warm-up logging only.",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("agency", "path")]
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["agency", "path"]),
        ]

    def __str__(self) -> str:
        return f"{self.agency_id}:{self.path}"


class WebsiteTheme(models.Model):
    """G3 — Themeable palette + copy for an agency's server-rendered public site.

    Additive on top of WebsiteConfig/WebsitePageCache (D1). One row per agency
    (OneToOne), nullable — if it does not exist the templates fall back to the
    existing --clay token defaults unchanged.

    ``accent`` is a hex colour, e.g. "#4F46E5". Empty string → use the
    Casanext --clay default (oklch 0.56 0.21 285).

    ``font`` is one of the safe whitelisted values. The template maps it to a
    Google Fonts URL and the CSS variable so arbitrary strings can't be injected.

    ``layout`` controls the hero/listing-grid layout variant in templates.

    ``hero_copy`` is the hero headline on the landing page (plain text, max 300).
    """

    FONT_CHOICES = [
        ("geist", "Geist (default)"),
        ("inter", "Inter"),
        ("dm_sans", "DM Sans"),
        ("lato", "Lato"),
        ("open_sans", "Open Sans"),
    ]

    LAYOUT_CHOICES = [
        ("grid", "Listing grid"),
        ("masonry", "Masonry"),
        ("map_split", "Map + list split"),
    ]

    agency = models.OneToOneField(
        "agencies.Agency",
        on_delete=models.CASCADE,
        related_name="website_theme",
    )

    accent = models.CharField(max_length=20, blank=True, default="")
    palette_json = models.JSONField(
        default=dict,
        blank=True,
        help_text="Extra design tokens (future use). Currently unused.",
    )
    font = models.CharField(max_length=40, choices=FONT_CHOICES, default="geist")
    layout = models.CharField(max_length=40, choices=LAYOUT_CHOICES, default="grid")
    hero_copy = models.CharField(
        max_length=300,
        blank=True,
        default="",
        help_text="Short headline shown on the agency landing page.",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Website theme"
        verbose_name_plural = "Website themes"

    def __str__(self) -> str:
        return f"Theme for {self.agency_id}"
