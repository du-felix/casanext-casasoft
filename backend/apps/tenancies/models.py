"""Tenancy — property-management vertical (G5).

A Tenancy links a Property to a tenant Contact for the duration of a lease.
The ``status`` field drives vacancy tracking; ``is_vacant`` is a derived
convenience property (also exposed as a DB-annotable pattern).

TenancyPortalToken stores a short-lived magic-link token so a tenant or
owner can view their tenancy status without a CRM login. The token pattern
mirrors the owner-report token approach (Phase A4) and uses the same
namespace convention as ``apps/public`` tokens.
"""

import secrets

from django.db import models
from django.utils import timezone


class TenancyStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    NOTICE = "notice", "Notice given"
    ENDED = "ended", "Ended"
    VACANT = "vacant", "Vacant"


class Tenancy(models.Model):
    """One lease agreement for one property."""

    agency = models.ForeignKey(
        "agencies.Agency",
        on_delete=models.CASCADE,
        related_name="tenancies",
    )
    property = models.ForeignKey(
        "properties.Property",
        on_delete=models.CASCADE,
        related_name="tenancies",
    )
    tenant_contact = models.ForeignKey(
        "contacts.Contact",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tenancies",
    )

    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True, help_text="Leave blank for open-ended leases")

    # Financials
    rent = models.DecimalField(max_digits=12, decimal_places=2, help_text="Monthly rent (CHF)")
    deposit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Security deposit amount (CHF)",
    )

    status = models.CharField(
        max_length=10,
        choices=TenancyStatus.choices,
        default=TenancyStatus.ACTIVE,
        db_index=True,
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["agency", "status"]),
            models.Index(fields=["property", "status"]),
        ]
        verbose_name_plural = "Tenancies"

    def __str__(self) -> str:
        tenant = (
            self.tenant_contact.display_name
            if self.tenant_contact
            else "Vacant"
        )
        return f"{self.property_id} — {tenant} ({self.status})"

    def is_vacant(self) -> bool:
        """True when the property has no active tenant."""
        return self.status == TenancyStatus.VACANT


class TenancyPortalToken(models.Model):
    """Magic-link token for owner/tenant self-service (namespace: tenancy-portal).

    Issued by the authed API (``POST /tenancies/{id}/mint-portal-link``) and
    resolved by the public router (``GET /rent/portal/{token}``).

    Tokens are 32-byte URL-safe strings (256 bits), valid for 30 days, and
    single-use: ``used_at`` is set on first access.
    """

    NAMESPACE = "tenancy-portal"
    TTL_DAYS = 30

    tenancy = models.ForeignKey(
        Tenancy,
        on_delete=models.CASCADE,
        related_name="portal_tokens",
    )
    token = models.CharField(max_length=64, unique=True, db_index=True)
    kind = models.CharField(
        max_length=10,
        choices=[("owner", "Owner"), ("tenant", "Tenant")],
        default="tenant",
    )
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.kind} token for tenancy {self.tenancy_id}"

    @property
    def is_valid(self) -> bool:
        return self.used_at is None and timezone.now() < self.expires_at

    @classmethod
    def mint(cls, tenancy: "Tenancy", kind: str = "tenant") -> "TenancyPortalToken":
        """Create a fresh token. Any previous unused tokens for this (tenancy, kind)
        are revoked (used_at set) to avoid stale links floating around."""
        now = timezone.now()
        cls.objects.filter(tenancy=tenancy, kind=kind, used_at__isnull=True).update(
            used_at=now
        )
        return cls.objects.create(
            tenancy=tenancy,
            kind=kind,
            token=secrets.token_urlsafe(32),
            expires_at=now + __import__("datetime").timedelta(days=cls.TTL_DAYS),
        )


class RentalApplication(models.Model):
    """Online rental application submitted via the public /rent endpoint.

    Creates a Lead (source=website) and stores the raw applicant data here
    for the broker's review. Linked to a vacancy Tenancy for traceability.
    """

    agency = models.ForeignKey(
        "agencies.Agency",
        on_delete=models.CASCADE,
        related_name="rental_applications",
    )
    tenancy = models.ForeignKey(
        Tenancy,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="applications",
        help_text="The vacant tenancy this application is for",
    )
    lead = models.ForeignKey(
        "leads.Lead",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="rental_applications",
    )

    # Applicant details (denormalised for the application snapshot)
    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80)
    email = models.EmailField()
    phone = models.CharField(max_length=40, blank=True)
    message = models.TextField(blank=True)
    move_in_date = models.DateField(null=True, blank=True)
    monthly_income = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Self-reported gross monthly income (CHF)",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.first_name} {self.last_name} → agency {self.agency_id}"
