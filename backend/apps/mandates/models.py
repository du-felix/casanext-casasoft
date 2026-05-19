"""Listing mandates (A4).

A Mandate is the agreement between the agency and a property owner to market a
property. It powers: the real Mandates page (replacing the hardcoded mock),
quarterly owner reports (PDF via the A1 WeasyPrint pipeline), and the public
owner-report magic link (token resolved on the C0 public router).
"""

from django.db import models


class Mandate(models.Model):
    class Kind(models.TextChoices):
        SALE = "sale", "Sale"
        RENT = "rent", "Rental"

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        PENDING = "pending", "Pending signature"
        EXPIRED = "expired", "Expired"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="mandates")
    property = models.ForeignKey(
        "properties.Property", on_delete=models.CASCADE, related_name="mandates"
    )
    owner_contact = models.ForeignKey(
        "contacts.Contact", on_delete=models.SET_NULL, null=True, blank=True, related_name="mandates"
    )

    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.SALE)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.ACTIVE)
    exclusive = models.BooleanField(default=True)

    signed_at = models.DateField(null=True, blank=True)
    expires_at = models.DateField(null=True, blank=True)
    commission_rate = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True, help_text="Percent"
    )
    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-signed_at", "-created_at"]
        indexes = [models.Index(fields=["agency", "status"])]

    def __str__(self) -> str:
        return f"Mandate #{self.pk} — {self.property.reference}"


class OwnerReportToken(models.Model):
    """A revocable magic link the owner uses to view their report without a
    login. The opaque value is signed (apps.public.tokens) over this row's id."""

    mandate = models.ForeignKey(Mandate, on_delete=models.CASCADE, related_name="report_tokens")
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    revoked = models.BooleanField(default=False)
    last_viewed_at = models.DateTimeField(null=True, blank=True)
    view_count = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"OwnerReportToken for mandate #{self.mandate_id}"
