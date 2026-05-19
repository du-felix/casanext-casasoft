"""Seller-side lead prediction — mandate acquisition prospects.

A Prospect is a *predicted likely seller*: an address the agency may want
to approach for a sale mandate. Scoring is driven only by
LEGALLY-AVAILABLE signals (see `scoring.py`). Restricted Swiss registry
data (Grundbuch) is never scraped — see the gated landregistry adapter.
"""

from django.db import models


class ProspectStatus(models.TextChoices):
    NEW = "new", "New"
    CONTACTED = "contacted", "Contacted"
    MEETING = "meeting", "Meeting"
    WON = "won", "Won"
    LOST = "lost", "Lost"


class Prospect(models.Model):
    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="prospects"
    )

    address = models.CharField(max_length=200)
    zip = models.CharField(max_length=20)
    city = models.CharField(max_length=120)
    owner_name = models.CharField(max_length=200, blank=True)

    # Only legally-available signals (ownership_years, building_permit_filed,
    # price_trend_pct, renovation_recent, life_event_public). Also stores the
    # AI outreach draft under signals_json["outreach"].
    signals_json = models.JSONField(default=dict, blank=True)
    score = models.IntegerField(default=0, help_text="0-100, deterministic from signals")
    status = models.CharField(
        max_length=15, choices=ProspectStatus.choices, default=ProspectStatus.NEW
    )

    lead = models.ForeignKey(
        "leads.Lead",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="acquisition_prospects",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-score", "-created_at"]
        indexes = [
            models.Index(fields=["agency", "-score"]),
        ]

    def __str__(self) -> str:
        return f"{self.address}, {self.zip} {self.city} ({self.score})"
