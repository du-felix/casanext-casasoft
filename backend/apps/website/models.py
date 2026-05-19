"""Models for the public GEO agency website (D1).

Two models, both website-owned so the app has a single, stable migration
history:

- ``WebsiteSettings`` — one row per :class:`agencies.Agency` (OneToOne). Holds
  the publish toggle, the public bio/headline/FAQ prose the agent controls,
  which listings are public (all-active vs. an explicit allow-list), and the
  custom-domain note. The agency's *branding* (logo, colours) already lives on
  ``Agency`` and is reused, not duplicated here.

- ``WebsitePageCache`` — pre-warmed AI prose so an LLM crawler hitting the
  public pages never triggers a live model call. Keyed by
  ``(agency, kind, key)`` (e.g. ``("listing", "<property_id>")``). The
  ``prewarm_website`` management command fills it; the views read it and fall
  back honestly to non-AI prose on a miss.

Mirrors the spend-bounding contract of C1's ``public.SmartListingCache`` (24h
TTL enforced in app code, no Celery in this pass) but is a separate table:
the public listing JSON (C1) and the crawlable HTML page (D1) have different
shapes and lifecycles, and ``apps.public`` is in the no-touch path for D1.
"""

from __future__ import annotations

from datetime import timedelta

from django.db import models
from django.utils import timezone


class WebsiteSettings(models.Model):
    """Per-agency public-website configuration.

    The OneToOne mirrors the "Public website" Settings tab. A missing row is
    treated as "website disabled" — :meth:`for_agency` lazily creates one with
    safe defaults (disabled) so the in-app form always has something to bind.
    """

    LISTING_MODE_ALL = "all_active"
    LISTING_MODE_SELECTED = "selected"
    LISTING_MODE_CHOICES = [
        (LISTING_MODE_ALL, "All active listings"),
        (LISTING_MODE_SELECTED, "Only selected listings"),
    ]

    agency = models.OneToOneField(
        "agencies.Agency",
        on_delete=models.CASCADE,
        related_name="website_settings",
    )

    # Publish gate. While False every public route 404s (the surface must not
    # leak that an agency exists until they opt in).
    enabled = models.BooleanField(default=False)

    # Agent-controlled public prose (NOT AI — this is their own copy).
    headline = models.CharField(max_length=200, blank=True)
    bio = models.TextField(
        blank=True,
        help_text="Public 'about the agency' text shown on the landing page.",
    )
    # [{"q": "...", "a": "..."}, ...] — rendered as a semantic FAQ block and as
    # FAQPage JSON-LD (LLMs cite Q/A pairs verbatim).
    faq_json = models.JSONField(default=list, blank=True)

    # Which listings are public.
    listing_mode = models.CharField(
        max_length=16,
        choices=LISTING_MODE_CHOICES,
        default=LISTING_MODE_ALL,
    )
    # Property ids explicitly allowed when listing_mode == "selected".
    selected_property_ids = models.JSONField(default=list, blank=True)

    # Custom domain note. We store the desired hostname so the DNS
    # instructions in the UI are concrete; actual TLS termination /
    # vhost wiring is out of scope this pass (documented honestly in the UI).
    custom_domain = models.CharField(max_length=255, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Website settings"
        verbose_name_plural = "Website settings"

    def __str__(self) -> str:
        state = "on" if self.enabled else "off"
        return f"WebsiteSettings<{self.agency_id}> ({state})"

    @classmethod
    def for_agency(cls, agency) -> "WebsiteSettings":
        """Get-or-create the settings row for an agency (defaults: disabled)."""
        obj, _ = cls.objects.get_or_create(agency=agency)
        return obj

    def public_property_queryset(self):
        """Active listings this agency has chosen to publish.

        ``status="active"`` is enforced regardless of mode so a draft/sold
        listing can never leak even if its id is stale in the allow-list.
        """
        from apps.properties.models import Property

        qs = Property.objects.filter(agency=self.agency, status="active")
        if self.listing_mode == self.LISTING_MODE_SELECTED:
            ids = [int(x) for x in (self.selected_property_ids or []) if x]
            qs = qs.filter(id__in=ids)
        return qs


class WebsitePageCache(models.Model):
    """Pre-warmed AI prose for a public website page.

    Bounds LLM spend + latency exactly like C1's ``SmartListingCache``: the
    crawl-facing views only ever *read* this; generation happens out-of-band
    in the ``prewarm_website`` command. ``content_json`` shape depends on
    ``kind``:

    - ``kind="listing"`` — neighborhood/persona-neutral narrative for one
      property: ``{"hero","summary","sections":[{title,body}],"cta"}``
      (same schema the C1 ``SMART_LISTING`` prompt emits).
    - ``kind="agency"`` — reserved for a future landing-page summary; the
      landing page currently composes from agent-authored bio + facts and
      needs no AI, so this kind is unused but the table supports it.

    TTL is enforced in app code (:meth:`is_fresh`); stale rows are simply
    regenerated on the next ``prewarm`` run. There is no Celery in this pass.
    """

    TTL = timedelta(hours=24)

    KIND_LISTING = "listing"
    KIND_AGENCY = "agency"
    KIND_CHOICES = [
        (KIND_LISTING, "Listing narrative"),
        (KIND_AGENCY, "Agency summary"),
    ]

    agency = models.ForeignKey(
        "agencies.Agency",
        on_delete=models.CASCADE,
        related_name="website_page_caches",
    )
    kind = models.CharField(max_length=16, choices=KIND_CHOICES)
    # Stable sub-key within (agency, kind). For listings: str(property_id).
    key = models.CharField(max_length=64)

    content_json = models.JSONField(default=dict, blank=True)
    # True when produced by a real model call; False = honest non-AI fallback.
    ai_generated = models.BooleanField(default=False)

    generated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-generated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["agency", "kind", "key"],
                name="uniq_websitepagecache_agency_kind_key",
            ),
        ]
        indexes = [
            models.Index(fields=["agency", "kind", "key"]),
        ]

    def is_fresh(self) -> bool:
        """True while the cached prose is non-empty and within its 24h TTL."""
        return bool(self.content_json) and (
            timezone.now() - self.generated_at
        ) < self.TTL

    def __str__(self) -> str:
        return f"WebsitePageCache<{self.agency_id}/{self.kind}/{self.key}>"
