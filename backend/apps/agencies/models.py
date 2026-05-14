"""Agency / Brokerage and branch office models."""

from django.db import models


class Agency(models.Model):
    """A real estate agency — the tenant in a multi-tenant setup."""

    name = models.CharField(max_length=200)
    legal_name = models.CharField(max_length=200, blank=True)
    slug = models.SlugField(unique=True)

    # Contact
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    website = models.URLField(blank=True)

    # Address
    street = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=120, blank=True)
    zip_code = models.CharField(max_length=20, blank=True)
    country = models.CharField(max_length=2, default="CH")

    # Branding
    logo_url = models.URLField(blank=True)
    brand_color = models.CharField(max_length=7, default="#0F172A")
    accent_color = models.CharField(max_length=7, default="#3B82F6")

    # Identifiers / legal
    vat_number = models.CharField(max_length=40, blank=True)
    sia_number = models.CharField(max_length=40, blank=True, help_text="Swiss real estate broker reg.")

    # Settings
    default_currency = models.CharField(max_length=3, default="CHF")
    default_locale = models.CharField(max_length=8, default="de-CH")
    languages = models.JSONField(default=list, blank=True)  # ["de", "fr", "it", "en"]

    # Which AI provider this agency wants for the /api/ai/* endpoints.
    # Empty = "auto": first configured AI-kind credential wins. Otherwise
    # must match an IntegrationProvider.slug whose credential is configured.
    ai_provider_slug = models.CharField(max_length=40, blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Agencies"
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Branch(models.Model):
    """An office / branch of an agency."""

    agency = models.ForeignKey(Agency, on_delete=models.CASCADE, related_name="branches")
    name = models.CharField(max_length=200)
    street = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=120, blank=True)
    zip_code = models.CharField(max_length=20, blank=True)
    country = models.CharField(max_length=2, default="CH")
    phone = models.CharField(max_length=40, blank=True)
    email = models.EmailField(blank=True)
    is_headquarters = models.BooleanField(default=False)

    class Meta:
        verbose_name_plural = "Branches"
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.agency.name} — {self.name}"
