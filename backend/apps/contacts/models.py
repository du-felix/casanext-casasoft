"""Contacts — clients, owners, tenants, leads."""

from django.conf import settings
from django.db import models


class Contact(models.Model):
    class Kind(models.TextChoices):
        BUYER = "buyer", "Buyer (interested)"
        SELLER = "seller", "Seller / Owner"
        TENANT = "tenant", "Tenant"
        LANDLORD = "landlord", "Landlord"
        PROSPECT = "prospect", "Prospect"
        SUPPLIER = "supplier", "Supplier / Partner"
        OTHER = "other", "Other"

    class Salutation(models.TextChoices):
        MR = "mr", "Mr."
        MRS = "mrs", "Mrs."
        MS = "ms", "Ms."
        DR = "dr", "Dr."
        COMPANY = "company", "Company"

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        DORMANT = "dormant", "Dormant"
        ARCHIVED = "archived", "Archived"
        BLOCKED = "blocked", "Blocked"

    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="contacts")

    kind = models.CharField(max_length=15, choices=Kind.choices, default=Kind.PROSPECT)
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.ACTIVE)
    salutation = models.CharField(max_length=10, choices=Salutation.choices, blank=True)

    first_name = models.CharField(max_length=80, blank=True)
    last_name = models.CharField(max_length=80, blank=True)
    company_name = models.CharField(max_length=200, blank=True)

    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    mobile = models.CharField(max_length=40, blank=True)

    # Address
    street = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=120, blank=True)
    zip_code = models.CharField(max_length=20, blank=True)
    country = models.CharField(max_length=2, default="CH")

    # Demographics
    birthdate = models.DateField(null=True, blank=True)
    language = models.CharField(max_length=8, default="de")
    nationality = models.CharField(max_length=2, blank=True)

    # CRM
    source = models.CharField(max_length=80, blank=True, help_text="How they found us")
    tags = models.JSONField(default=list, blank=True)
    notes = models.TextField(blank=True)

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="owned_contacts",
    )

    # Compliance
    gdpr_consent = models.BooleanField(default=False)
    gdpr_consent_at = models.DateTimeField(null=True, blank=True)
    newsletter_opt_in = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["agency", "kind"]),
            models.Index(fields=["last_name", "first_name"]),
            models.Index(fields=["email"]),
        ]

    def __str__(self) -> str:
        if self.company_name:
            return self.company_name
        return f"{self.first_name} {self.last_name}".strip() or self.email or "Unnamed contact"

    @property
    def display_name(self) -> str:
        return str(self)


class SearchProfile(models.Model):
    """A buyer's wish-list used to match against new listings."""

    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="search_profiles")
    title = models.CharField(max_length=120)
    is_active = models.BooleanField(default=True)

    # Filters
    property_types = models.JSONField(default=list, blank=True)
    offer_type = models.CharField(max_length=10, blank=True)  # sale | rent
    regions = models.JSONField(default=list, blank=True)
    cities = models.JSONField(default=list, blank=True)
    zip_codes = models.JSONField(default=list, blank=True)

    min_price = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    max_price = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    min_rooms = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    max_rooms = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    min_living_surface = models.PositiveIntegerField(null=True, blank=True)
    max_living_surface = models.PositiveIntegerField(null=True, blank=True)

    required_features = models.JSONField(default=list, blank=True)  # ["balcony","garage"]
    notes = models.TextField(blank=True)

    notify_email = models.BooleanField(default=True)
    notify_in_app = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.contact.display_name})"


class BuyerProfile(models.Model):
    """An LLM-distilled, evolving understanding of what a buyer actually wants.

    One row per contact (nullable — only buyers/prospects with enough signal
    get one). Unlike the static `SearchProfile` (an explicit wish-list the
    agent typed in) this is *derived* from behaviour: activity timeline,
    email history, viewings attended, cross-listing inquiries. It is
    re-computed (debounced) whenever new activity is logged so it "evolves."

    `signals_json` holds the structured extraction (needs / concerns /
    budget flexibility / intent / cross-listing interest). `budget_estimate`
    is fed back into `apps/ai/matching.py` scoring.
    """

    contact = models.OneToOneField(
        Contact, on_delete=models.CASCADE, related_name="buyer_profile"
    )
    summary = models.TextField(blank=True)
    signals_json = models.JSONField(default=dict, blank=True)
    budget_estimate = models.DecimalField(
        max_digits=14, decimal_places=2, null=True, blank=True
    )
    confidence = models.FloatField(default=0.0)  # 0..1, model self-assessed
    refreshed_at = models.DateTimeField(null=True, blank=True)  # last refresh() run
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"BuyerProfile<{self.contact.display_name}>"


class ContactActivity(models.Model):
    """Activity timeline for a contact."""

    class Kind(models.TextChoices):
        CALL = "call", "Call"
        EMAIL = "email", "Email"
        MEETING = "meeting", "Meeting"
        NOTE = "note", "Note"
        VIEWING = "viewing", "Viewing"
        TASK = "task", "Task"
        STATUS_CHANGE = "status_change", "Status change"
        DOCUMENT = "document", "Document"

    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="activities")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    kind = models.CharField(max_length=20, choices=Kind.choices)
    title = models.CharField(max_length=200)
    body = models.TextField(blank=True)
    related_property = models.ForeignKey(
        "properties.Property", on_delete=models.SET_NULL, null=True, blank=True
    )
    occurred_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-occurred_at"]
        verbose_name_plural = "Contact activities"
