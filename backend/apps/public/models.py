"""Public buyer-side concierge — conversation state for the listing-page assistant.

This app is intentionally self-contained and its single router is PUBLIC
(no session auth). It only persists concierge conversations and, when a buyer
gives an email, creates a Lead in the existing pipeline so the broker sees it.
"""

from datetime import timedelta

from django.db import models
from django.utils import timezone


class ConciergeSession(models.Model):
    """One buyer's conversation with the public listing-page assistant.

    `transcript_json` is an append-only list of {role, content, at} turns.
    `captured_json` accumulates heuristically detected qualification fields
    (budget / financing / timeline / email / name). When an email is captured
    we materialise a Lead and link it here so it is never created twice.
    """

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="concierge_sessions"
    )
    property = models.ForeignKey(
        "properties.Property",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="concierge_sessions",
    )
    session_id = models.CharField(max_length=64, db_index=True)
    transcript_json = models.JSONField(default=list, blank=True)
    captured_json = models.JSONField(default=dict, blank=True)
    lead = models.ForeignKey(
        "leads.Lead",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="concierge_sessions",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["agency", "session_id"]),
        ]

    def __str__(self) -> str:
        return f"Concierge {self.session_id} ({self.agency_id})"


class SmartListingCache(models.Model):
    """A persona-tailored AI narrative for one public listing.

    The public Smart Listing endpoint (C1) is unauthenticated and calls an
    LLM. To bound spend and latency we cache the generated narrative per
    ``(property, persona)`` for 24h. A cache row stores the rendered hero +
    sections JSON, the persona it was generated for, and a ``view_count`` the
    public endpoint increments so the in-app management view can show real
    traffic instead of a mock number.

    TTL is enforced in application code (``is_fresh``) rather than via a DB
    job — there is no Celery in this pass; stale rows are simply regenerated
    on the next request and overwritten.
    """

    TTL = timedelta(hours=24)

    PERSONAS = ("family", "investor", "couple", "pro")

    property = models.ForeignKey(
        "properties.Property",
        on_delete=models.CASCADE,
        related_name="smart_listing_caches",
    )
    persona = models.CharField(max_length=16)
    # {"hero": str, "summary": str, "sections": [{"title": str, "body": str}, ...], "cta": str}
    content_json = models.JSONField(default=dict, blank=True)
    view_count = models.PositiveIntegerField(default=0)

    generated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-generated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["property", "persona"],
                name="uniq_smartlisting_property_persona",
            ),
        ]
        indexes = [
            models.Index(fields=["property", "persona"]),
        ]

    def is_fresh(self) -> bool:
        """True while the cached narrative is within its 24h TTL.

        Plain method (not a ``@property``) — the ``property`` FK field name
        shadows the built-in ``property`` decorator inside this class body.
        """
        return bool(self.content_json) and (
            timezone.now() - self.generated_at
        ) < self.TTL

    def __str__(self) -> str:
        return f"SmartListing {self.property_id}/{self.persona}"
