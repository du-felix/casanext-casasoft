"""Provider catalog + per-agency credential storage.

This is the seam that turns "lying buttons" into "honest gates": every partner
integration in the app reads its connection state from `IntegrationCredential`.
When a partner contract lands, we drop in a real `adapters/<slug>.py` and the
UI flips from gated to live without any other change.
"""

from django.db import models


class IntegrationProvider(models.Model):
    KIND_CHOICES = [
        ("portal", "Listing portal"),
        ("social", "Social media"),
        ("email", "Email"),
        ("ai", "AI / LLM"),
        ("valuation", "Valuation"),
        ("photography", "Photography"),
        ("esign", "E-signature"),
        ("accounting", "Accounting"),
        ("tour", "Virtual tour"),
        ("social", "Social media"),
        ("connector", "CRM connector"),
        ("gateway", "Data gateway"),
        ("other", "Other"),
    ]

    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=120)
    kind = models.CharField(max_length=20, choices=KIND_CHOICES)
    description = models.CharField(max_length=400, blank=True)
    docs_url = models.URLField(blank=True)
    # what the agency needs to supply
    requires_api_key = models.BooleanField(default=False)
    requires_oauth = models.BooleanField(default=False)
    requires_imap = models.BooleanField(default=False)
    # public field names that the UI should render in the config form
    # e.g. [{"key": "api_key", "label": "API key", "type": "password"}]
    config_schema = models.JSONField(default=list, blank=True)
    # has a real adapter been implemented?
    adapter_status = models.CharField(
        max_length=20,
        choices=[("ready", "Ready"), ("stub", "Stub (partner contract required)")],
        default="stub",
    )

    class Meta:
        ordering = ["kind", "name"]

    def __str__(self) -> str:
        return self.name


class IntegrationCredential(models.Model):
    STATUS = [
        ("not_configured", "Not configured"),
        ("configured", "Configured"),
        ("error", "Error"),
    ]

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="integrations"
    )
    provider = models.ForeignKey(
        IntegrationProvider, on_delete=models.CASCADE, related_name="credentials"
    )
    # secret material. Never returned by the API; only `status` + last_synced_at are exposed.
    config_json = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=20, choices=STATUS, default="not_configured")
    last_synced_at = models.DateTimeField(null=True, blank=True)
    last_error = models.CharField(max_length=400, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("agency", "provider")]
        ordering = ["provider__name"]

    def __str__(self) -> str:
        return f"{self.agency.name} → {self.provider.name} ({self.status})"


class GatewayChannel(models.Model):
    """Tracks every data-channel connected to an agency via the Gateway.

    Three channel kinds:
    - ``portal`` — outbound SwissRETS push (ImmoScout24, Homegate, Newhome).
      Derived from ``PortalPublication`` rows + IntegrationCredential.
    - ``feed`` — outbound pull feed URL (SwissRETS JSON/XML that a portal or
      screen-system can pull on a schedule; no credentials required from us).
    - ``rem`` — inbound REM/ERP import channel. Requires a partner adapter.

    Portal channels are auto-derived by ``/api/integrations/gateway/channels``
    from existing PortalPublication rows; ``feed`` and ``rem`` rows are created
    explicitly. This model stores the explicit rows; the list endpoint merges
    both sources.
    """

    KIND_CHOICES = [
        ("portal", "Portal (outbound push)"),
        ("feed", "Feed (outbound pull URL)"),
        ("rem", "REM / ERP (inbound import)"),
    ]

    STATUS_CHOICES = [
        ("active", "Active"),
        ("paused", "Paused"),
        ("error", "Error"),
        ("pending", "Pending"),
    ]

    agency = models.ForeignKey(
        "agencies.Agency",
        on_delete=models.CASCADE,
        related_name="gateway_channels",
    )
    kind = models.CharField(max_length=10, choices=KIND_CHOICES)
    slug = models.SlugField(max_length=80)
    label = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")
    last_sync_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("agency", "kind", "slug")]
        ordering = ["kind", "slug"]

    def __str__(self) -> str:
        return f"{self.agency.name} / {self.kind}:{self.slug} ({self.status})"
