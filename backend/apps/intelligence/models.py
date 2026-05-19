"""Outcome-learning loop + native CMA persistence.

Two models:
- Outcome   — a denormalized record of "what actually happened" (lead won/lost,
              property sold, reply responded). The substrate for future
              outcome-driven scoring. Today it's populated by a scan; the
              feature-store column (features_json) is reserved for the model.
- CMAReport — a persisted comparative market analysis (low/mid/high band,
              confidence, narrative, the comparables it was derived from).
"""

from django.db import models


class Outcome(models.Model):
    """One observed real-world result, keyed to its source entity.

    `kind` is the event class; `target_type`/`target_id` point back at the
    originating row (e.g. "lead"/42). `features_json` is a reserved feature
    snapshot for later supervised learning — empty until a model writes it.
    """

    KIND_LEAD_WON = "lead_won"
    KIND_LEAD_LOST = "lead_lost"
    KIND_PROPERTY_SOLD = "property_sold"
    KIND_REPLY_RESPONDED = "reply_responded"
    KIND_CHOICES = [
        (KIND_LEAD_WON, "Lead won"),
        (KIND_LEAD_LOST, "Lead lost"),
        (KIND_PROPERTY_SOLD, "Property sold/rented"),
        (KIND_REPLY_RESPONDED, "Reply responded"),
    ]

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="intelligence_outcomes"
    )
    kind = models.CharField(max_length=24, choices=KIND_CHOICES)
    target_type = models.CharField(max_length=32)
    target_id = models.PositiveIntegerField()
    features_json = models.JSONField(default=dict, blank=True)
    result = models.CharField(max_length=32, blank=True)
    value = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["agency", "kind", "-created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["agency", "kind", "target_type", "target_id"],
                name="uniq_outcome_per_target",
            )
        ]
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.kind} {self.target_type}#{self.target_id}"


class CMAReport(models.Model):
    """A persisted comparative market analysis for one property.

    Numbers are deterministic (derived from DB comparables). `narrative` is an
    optional LLM rationale — empty string when no AI provider is configured.
    """

    property = models.ForeignKey(
        "properties.Property", on_delete=models.CASCADE, related_name="cma_reports"
    )
    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="cma_reports"
    )
    low = models.DecimalField(max_digits=14, decimal_places=2)
    mid = models.DecimalField(max_digits=14, decimal_places=2)
    high = models.DecimalField(max_digits=14, decimal_places=2)
    confidence = models.FloatField(help_text="0-1; scales with comparable count")
    narrative = models.TextField(blank=True)
    comparables_json = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["property", "-created_at"]),
            models.Index(fields=["agency", "-created_at"]),
        ]
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"CMA {self.property_id} @ {self.mid}"
