"""Website builder models — theme per agency.

D1 (GEO websites) shipped server-rendered Django views at /a/<slug>/.
G3 adds WebsiteTheme so those pages are agency-branded rather than all
sharing the Casanext default palette.

Design: one row per agency (OneToOne), nullable — if it does not exist the
templates fall back to the existing --clay token defaults unchanged.
"""

from django.db import models


class WebsiteTheme(models.Model):
    """Themeable palette + copy for an agency's server-rendered public site.

    ``palette_json`` stores extra design tokens as a plain dict; reserved for
    future use (e.g. secondary, surface, text colours). For now the only
    required token is ``accent`` which maps to the site's primary colour.

    ``font`` is one of the safe values below — the template resolves it to a
    Google Fonts URL and the CSS variable so XSS is never a concern.

    ``layout`` controls the hero/listing-grid layout variant.

    ``hero_copy`` is a short headline / tagline shown on the landing page; it
    may be plain text with no HTML. Max 300 chars.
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

    # --- Visual identity ---
    # Hex colour string, e.g. "#4F46E5". Empty = fall back to --clay token.
    accent = models.CharField(max_length=20, blank=True, default="")
    palette_json = models.JSONField(
        default=dict,
        blank=True,
        help_text="Extra design tokens (future). Currently unused.",
    )
    font = models.CharField(max_length=40, choices=FONT_CHOICES, default="geist")
    layout = models.CharField(max_length=40, choices=LAYOUT_CHOICES, default="grid")

    # --- Copy ---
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
        return f"Theme for {self.agency.name}"
