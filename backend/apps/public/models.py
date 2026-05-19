"""Public buyer-side concierge — conversation state for the listing-page assistant.

This app is intentionally self-contained and its single router is PUBLIC
(no session auth). It only persists concierge conversations and, when a buyer
gives an email, creates a Lead in the existing pipeline so the broker sees it.
"""

from django.db import models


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
