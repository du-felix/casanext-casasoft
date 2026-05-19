"""Open Integration API — API keys, webhooks, connector field mapping."""

import hashlib
import secrets

from django.db import models


class ApiKey(models.Model):
    """Agency-scoped API key for the versioned v1 API surface.

    Only key_hash is stored; the full key is shown once at creation time
    and cannot be recovered. The 8-character prefix (e.g. ``cnx_abc12345``)
    lets users identify which key made a request.
    """

    SCOPE_CHOICES = [
        ("contacts:read", "Contacts — read"),
        ("contacts:write", "Contacts — write"),
        ("properties:read", "Properties — read"),
        ("properties:write", "Properties — write"),
        ("leads:read", "Leads — read"),
        ("leads:write", "Leads — write"),
    ]

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="api_keys"
    )
    name = models.CharField(max_length=120, help_text="Human-readable label")
    # First 12 chars of the raw key (prefix ``cnx_`` + 8 chars) — stored plaintext
    # so the UI can show "…abc12345" to identify the key without revealing the full secret.
    prefix = models.CharField(max_length=20)
    key_hash = models.CharField(
        max_length=64,
        unique=True,
        help_text="SHA-256 hex of the raw key — only this is stored.",
    )
    scopes = models.JSONField(
        default=list,
        help_text="List of scope strings, e.g. ['contacts:read', 'leads:write']",
    )
    last_used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.prefix}… ({self.agency.name})"

    @property
    def is_active(self) -> bool:
        return self.revoked_at is None

    @staticmethod
    def generate() -> tuple[str, str, str]:
        """Return (raw_key, prefix, key_hash) for a new key.

        The raw key is ``cnx_`` + 32 url-safe random chars (total 37 chars).
        """
        raw = "cnx_" + secrets.token_urlsafe(32)
        prefix = raw[:12]
        key_hash = hashlib.sha256(raw.encode()).hexdigest()
        return raw, prefix, key_hash

    @staticmethod
    def hash_key(raw: str) -> str:
        return hashlib.sha256(raw.encode()).hexdigest()


class Webhook(models.Model):
    """Outbound webhook subscription.

    The ``secret`` is used to sign POST payloads with HMAC-SHA256.
    The receiving service should validate ``X-Casanext-Signature`` against
    ``hmac.new(secret.encode(), body, 'sha256').hexdigest()``.
    """

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="webhooks"
    )
    url = models.URLField(max_length=500)
    # JSON array of event slugs, e.g. ["contact.created", "lead.created"]
    events = models.JSONField(default=list)
    secret = models.CharField(max_length=64, blank=True)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.agency.name} → {self.url}"

    @staticmethod
    def generate_secret() -> str:
        return secrets.token_hex(32)


class ConnectorMapping(models.Model):
    """Per-agency field-map for CRM connector sync (HubSpot, Salesforce, …).

    ``connector_slug`` references the integration provider slug (e.g. ``hubspot``).
    ``field_map`` is a JSON object mapping Casanext field names to connector fields,
    e.g. ``{"email": "email", "first_name": "firstname"}``.
    """

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="connector_mappings"
    )
    connector_slug = models.SlugField(
        help_text="Must match an IntegrationProvider slug (hubspot, salesforce, …)"
    )
    field_map = models.JSONField(
        default=dict,
        help_text="Casanext field → connector field name mapping",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("agency", "connector_slug")]
        ordering = ["connector_slug"]

    def __str__(self) -> str:
        return f"{self.agency.name} / {self.connector_slug}"
