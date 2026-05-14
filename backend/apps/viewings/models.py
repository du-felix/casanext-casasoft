"""Property viewings and appointments."""

from django.conf import settings
from django.db import models


class Viewing(models.Model):
    class Status(models.TextChoices):
        SCHEDULED = "scheduled", "Scheduled"
        CONFIRMED = "confirmed", "Confirmed"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"
        NO_SHOW = "no_show", "No-show"

    class Outcome(models.TextChoices):
        INTERESTED = "interested", "Interested"
        OFFER = "offer", "Made offer"
        NEUTRAL = "neutral", "Neutral"
        NOT_INTERESTED = "not_interested", "Not interested"
        REVISIT = "revisit", "Wants revisit"

    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="viewings")
    property = models.ForeignKey(
        "properties.Property", on_delete=models.CASCADE, related_name="viewings"
    )
    contact = models.ForeignKey(
        "contacts.Contact", on_delete=models.SET_NULL, null=True, blank=True, related_name="viewings"
    )
    agent = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="viewings_as_agent",
    )

    scheduled_at = models.DateTimeField()
    duration_minutes = models.PositiveIntegerField(default=45)
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.SCHEDULED)
    outcome = models.CharField(max_length=20, choices=Outcome.choices, blank=True)

    is_group_viewing = models.BooleanField(default=False)
    attendees_count = models.PositiveIntegerField(default=1)

    feedback = models.TextField(blank=True)
    internal_notes = models.TextField(blank=True)

    reminder_sent = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["scheduled_at"]
        indexes = [
            models.Index(fields=["agency", "scheduled_at"]),
            models.Index(fields=["agent", "scheduled_at"]),
            models.Index(fields=["property", "scheduled_at"]),
        ]

    def __str__(self) -> str:
        return f"Viewing of {self.property.reference} @ {self.scheduled_at:%Y-%m-%d %H:%M}"
