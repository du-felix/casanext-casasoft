"""Mandates — owner brokerage agreements + magic-link owner reports.

A Mandate is the contract between the agency and a property owner (the
seller / landlord Contact) to market one Property. Owners can be sent a
read-only "magic link" — an opaque OwnerReportToken — that lets them see a
generated quarterly activity report without an account.
"""

import builtins
import secrets

from django.db import models
from django.utils import timezone


def _gen_token() -> str:
    """43-char URL-safe opaque token (256 bits). Unguessable; the token IS the auth."""
    return secrets.token_urlsafe(32)


class Mandate(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ACTIVE = "active", "Active"
        EXPIRING = "expiring", "Expiring soon"
        EXPIRED = "expired", "Expired"
        COMPLETED = "completed", "Completed"
        RELEASED = "released", "Released"

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="mandates"
    )
    property = models.ForeignKey(
        "properties.Property", on_delete=models.CASCADE, related_name="mandates"
    )
    owner_contact = models.ForeignKey(
        "contacts.Contact",
        on_delete=models.PROTECT,
        related_name="mandates",
        help_text="The seller / landlord this agreement is with.",
    )

    signed_at = models.DateField(null=True, blank=True)
    expires_at = models.DateField(null=True, blank=True)

    commission_rate = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Percentage of sale price, e.g. 3.00. Null when a flat fee applies.",
    )
    commission_flat = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Flat fee in agency currency (alternative to a rate).",
    )
    exclusive = models.BooleanField(default=True)
    status = models.CharField(
        max_length=15, choices=Status.choices, default=Status.ACTIVE
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["agency", "status"]),
            models.Index(fields=["expires_at"]),
        ]

    def __str__(self) -> str:
        return f"Mandate {self.reference} — {self.property.reference}"

    @builtins.property
    def reference(self) -> str:
        year = (self.signed_at or self.created_at or timezone.now()).year
        return f"M-{year}-{self.pk:04d}" if self.pk else f"M-{year}-NEW"

    @builtins.property
    def days_left(self) -> int | None:
        if not self.expires_at:
            return None
        return (self.expires_at - timezone.now().date()).days

    @builtins.property
    def commission_label(self) -> str:
        if self.commission_flat:
            return f"Flat CHF {self.commission_flat:,.0f}"
        if self.commission_rate is not None:
            return f"{self.commission_rate:g} % + VAT"
        return "—"

    @builtins.property
    def effective_status(self) -> str:
        """Derive a live status from dates (without mutating the row)."""
        if self.status in (self.Status.COMPLETED, self.Status.RELEASED, self.Status.DRAFT):
            return self.status
        dl = self.days_left
        if dl is None:
            return self.status
        if dl < 0:
            return self.Status.EXPIRED
        if dl < 30:
            return self.Status.EXPIRING
        return self.Status.ACTIVE


class OwnerReportToken(models.Model):
    """Opaque magic-link token granting an owner read-only access to one mandate.

    The token string itself is the only credential. It is generated with
    `secrets.token_urlsafe(32)` (256 bits of entropy) so it cannot be guessed
    or enumerated, and it is checked for expiry on every public read.
    """

    mandate = models.ForeignKey(
        Mandate, on_delete=models.CASCADE, related_name="owner_tokens"
    )
    token = models.CharField(
        max_length=64, unique=True, default=_gen_token, editable=False
    )
    expires_at = models.DateTimeField()
    last_accessed_at = models.DateTimeField(null=True, blank=True)
    access_count = models.PositiveIntegerField(default=0)
    revoked = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["token"])]

    def __str__(self) -> str:
        return f"OwnerLink {self.token[:8]}… → {self.mandate_id}"

    @property
    def is_valid(self) -> bool:
        return not self.revoked and self.expires_at > timezone.now()
