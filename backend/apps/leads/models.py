"""Leads / Deals — the sales pipeline."""

from django.conf import settings
from django.db import models


class Stage(models.TextChoices):
    NEW = "new", "New"
    QUALIFIED = "qualified", "Qualified"
    VIEWING = "viewing", "Viewing scheduled"
    OFFER = "offer", "Offer made"
    NEGOTIATION = "negotiation", "Negotiation"
    WON = "won", "Won"
    LOST = "lost", "Lost"


class Source(models.TextChoices):
    WEBSITE = "website", "Website"
    PORTAL = "portal", "Property portal"
    REFERRAL = "referral", "Referral"
    WALK_IN = "walk_in", "Walk-in"
    CALL = "call", "Phone call"
    SOCIAL = "social", "Social media"
    EVENT = "event", "Event / fair"
    OTHER = "other", "Other"


class Lead(models.Model):
    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="leads")
    contact = models.ForeignKey("contacts.Contact", on_delete=models.CASCADE, related_name="leads")
    property = models.ForeignKey(
        "properties.Property", on_delete=models.SET_NULL, null=True, blank=True, related_name="leads"
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="assigned_leads"
    )

    title = models.CharField(max_length=200)
    stage = models.CharField(max_length=20, choices=Stage.choices, default=Stage.NEW)
    source = models.CharField(max_length=20, choices=Source.choices, default=Source.WEBSITE)

    estimated_value = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    expected_commission = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    probability = models.PositiveIntegerField(default=10, help_text="0-100")

    expected_close_date = models.DateField(null=True, blank=True)
    actual_close_date = models.DateField(null=True, blank=True)
    lost_reason = models.CharField(max_length=200, blank=True)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["agency", "stage"]),
            models.Index(fields=["assigned_to", "stage"]),
        ]

    def __str__(self) -> str:
        return f"{self.title} — {self.stage}"
