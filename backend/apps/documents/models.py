"""Document management — contracts, viewing protocols, exposés."""

from django.conf import settings
from django.db import models


class Document(models.Model):
    class Kind(models.TextChoices):
        EXPOSE = "expose", "Exposé / Brochure"
        CONTRACT = "contract", "Contract"
        VIEWING_PROTOCOL = "viewing_protocol", "Viewing protocol"
        HANDOVER = "handover", "Handover protocol"
        ID_DOCUMENT = "id", "ID / KYC document"
        FLOOR_PLAN = "floor_plan", "Floor plan"
        CERTIFICATE = "certificate", "Certificate"
        INVOICE = "invoice", "Invoice"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        SENT = "sent", "Sent for signature"
        SIGNED = "signed", "Signed"
        ARCHIVED = "archived", "Archived"

    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="documents")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="documents"
    )

    name = models.CharField(max_length=200)
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.OTHER)
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.DRAFT)

    # Either a remote URL (legacy / external doc) OR a locally-stored file.
    file_url = models.URLField(max_length=500, blank=True)
    file = models.FileField(upload_to="documents/%Y/%m/", blank=True, null=True)
    file_size_kb = models.PositiveIntegerField(default=0)
    mime_type = models.CharField(max_length=80, blank=True)

    related_property = models.ForeignKey(
        "properties.Property", on_delete=models.SET_NULL, null=True, blank=True, related_name="documents"
    )
    related_contact = models.ForeignKey(
        "contacts.Contact", on_delete=models.SET_NULL, null=True, blank=True, related_name="documents"
    )
    related_lead = models.ForeignKey(
        "leads.Lead", on_delete=models.SET_NULL, null=True, blank=True, related_name="documents"
    )

    tags = models.JSONField(default=list, blank=True)
    notes = models.TextField(blank=True)

    expires_at = models.DateField(null=True, blank=True)
    signed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["agency", "kind"]),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.kind})"
