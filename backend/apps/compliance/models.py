"""Swiss compliance automation — GwG/KYC + DSG consent ledger.

These models support the broker's regulatory obligations:
- KycCheck: AML/KYC ("Geldwäschereigesetz", GwG) due-diligence record per contact.
- ConsentRecord: append-only DSG (Swiss Data Protection Act) consent ledger.

Nothing here is legal advice. The records are an audit aid; a licensed
compliance officer / professional makes the actual determination.
"""

from django.db import models


class KycCheck(models.Model):
    """AML/KYC due-diligence record for a contact (GwG).

    Refreshed (one row reused per contact within an agency) each time the
    /kyc endpoint is hit so the latest screening result is visible.
    """

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CLEARED = "cleared", "Cleared"
        FLAGGED = "flagged", "Flagged"

    class RiskLevel(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        HIGH = "high", "High"

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="kyc_checks"
    )
    contact = models.ForeignKey(
        "contacts.Contact", on_delete=models.CASCADE, related_name="kyc_checks"
    )

    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PENDING
    )
    risk_level = models.CharField(
        max_length=10, choices=RiskLevel.choices, default=RiskLevel.LOW
    )
    pep_flag = models.BooleanField(
        default=False, help_text="Politically Exposed Person flag"
    )
    notes = models.TextField(blank=True)

    checked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["agency", "status"]),
            models.Index(fields=["contact"]),
        ]

    def __str__(self) -> str:
        return f"KYC {self.contact_id} — {self.status}/{self.risk_level}"


class ConsentRecord(models.Model):
    """Append-only DSG consent ledger.

    Never updated or deleted — each grant/withdrawal is a new row so the
    full consent history is auditable.
    """

    class Kind(models.TextChoices):
        DSG = "dsg", "Data protection (DSG)"
        MARKETING = "marketing", "Marketing / newsletter"

    contact = models.ForeignKey(
        "contacts.Contact", on_delete=models.CASCADE, related_name="consent_records"
    )
    kind = models.CharField(max_length=15, choices=Kind.choices)
    granted = models.BooleanField()
    source = models.CharField(
        max_length=120, blank=True, help_text="Where consent was captured"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["contact", "kind"]),
        ]

    def __str__(self) -> str:
        state = "granted" if self.granted else "withdrawn"
        return f"Consent {self.kind} {state} ({self.contact_id})"
