"""Open Integration API — API keys + outbound webhooks.

This app is the *public, machine-facing* surface of Casanext. It is
deliberately separate from the session-authenticated SPA API:

- `ApiKey` — a per-agency bearer token. Only the SHA-256 hash is stored;
  the plaintext is shown exactly once at creation time. Scopes gate which
  resources a key may read/write.
- `Webhook` — a per-agency outbound HTTP endpoint that receives HMAC-signed
  POSTs when contacts/leads/viewings change. The shared secret is stored so
  we can sign; it is never returned by the API after creation.

Both are the seam third-party connectors (HubSpot/Salesforce/Dynamics/Zapier)
authenticate and subscribe through.
"""

from __future__ import annotations

import hashlib
import secrets

from django.db import models

API_KEY_PREFIX = "csk_"  # "casanext key" — recognisable in logs/secrets scanners

# The full menu of scopes. A key carries a subset. `*` is an explicit
# super-scope for trusted internal connectors only.
SCOPES = [
    "contacts:read",
    "contacts:write",
    "properties:read",
    "properties:write",
    "leads:read",
    "leads:write",
]

# Events a Webhook can subscribe to. `*` subscribes to everything.
WEBHOOK_EVENTS = [
    "contact.created",
    "contact.updated",
    "lead.created",
    "lead.updated",
    "lead.stage_changed",
    "viewing.created",
]


def hash_key(raw: str) -> str:
    """One-way hash. We never store or log the plaintext key."""
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def generate_key() -> tuple[str, str]:
    """Return (plaintext, sha256). Plaintext is shown once, then discarded."""
    raw = API_KEY_PREFIX + secrets.token_urlsafe(32)
    return raw, hash_key(raw)


class ApiKey(models.Model):
    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="api_keys"
    )
    name = models.CharField(
        max_length=120, help_text="Human label, e.g. 'Zapier production'"
    )
    # SHA-256 of the plaintext key. Indexed for O(1) auth lookups.
    key_hash = models.CharField(max_length=64, unique=True, db_index=True)
    # Last 4 chars of the plaintext, so the UI can show `csk_…a1b2` after creation.
    key_suffix = models.CharField(max_length=8, blank=True)
    # Subset of SCOPES. Empty == no access (key is inert until scoped).
    scopes = models.JSONField(default=list, blank=True)
    last_used = models.DateTimeField(null=True, blank=True)
    revoked = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.name} ({self.agency_id}) — {'revoked' if self.revoked else 'active'}"

    def has_scope(self, scope: str) -> bool:
        s = self.scopes or []
        return "*" in s or scope in s


class Webhook(models.Model):
    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="webhooks"
    )
    url = models.URLField()
    # Subset of WEBHOOK_EVENTS, or ["*"] for all.
    events = models.JSONField(default=list, blank=True)
    # HMAC-SHA256 shared secret. Auto-generated; returned once at creation.
    secret = models.CharField(max_length=80)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_delivery_at = models.DateTimeField(null=True, blank=True)
    last_status = models.CharField(max_length=200, blank=True)
    failure_count = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.url} ({self.agency_id})"

    def subscribes_to(self, event: str) -> bool:
        e = self.events or []
        return "*" in e or event in e

    @staticmethod
    def generate_secret() -> str:
        return "whsec_" + secrets.token_urlsafe(24)


class ConnectorMapping(models.Model):
    """Field-mapping + sync state for an outbound CRM connector.

    Mirrors the `IntegrationCredential` pattern: the *credential* (OAuth /
    API key for HubSpot et al.) lives in `apps.integrations`; this row holds
    the connector-specific mapping + cursor so a real `sync()` adapter can
    push/pull deltas. Real today; the adapter body is the only stub.
    """

    DIRECTIONS = [
        ("push", "Casanext → connector"),
        ("pull", "Connector → Casanext"),
        ("bidirectional", "Two-way"),
    ]

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="connector_mappings"
    )
    # Matches an IntegrationProvider.slug (hubspot/salesforce/dynamics/zapier).
    connector_slug = models.SlugField()
    # "contacts" | "properties" | "leads"
    resource = models.CharField(max_length=20)
    direction = models.CharField(
        max_length=15, choices=DIRECTIONS, default="bidirectional"
    )
    # {"casanext_field": "remote_field", ...}
    field_map = models.JSONField(default=dict, blank=True)
    enabled = models.BooleanField(default=True)
    last_synced_at = models.DateTimeField(null=True, blank=True)
    last_error = models.CharField(max_length=400, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("agency", "connector_slug", "resource")]
        ordering = ["connector_slug", "resource"]

    def __str__(self) -> str:
        return f"{self.connector_slug}:{self.resource} ({self.agency_id})"
