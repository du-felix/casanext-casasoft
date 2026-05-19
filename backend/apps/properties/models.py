"""Property listings — the core CRM entity for real estate."""

from django.conf import settings
from django.db import models


class PropertyType(models.TextChoices):
    APARTMENT = "apartment", "Apartment"
    HOUSE = "house", "House"
    VILLA = "villa", "Villa"
    LOFT = "loft", "Loft"
    STUDIO = "studio", "Studio"
    OFFICE = "office", "Office"
    RETAIL = "retail", "Retail"
    LAND = "land", "Land / Plot"
    PARKING = "parking", "Parking"
    COMMERCIAL = "commercial", "Commercial"
    INDUSTRIAL = "industrial", "Industrial"
    OTHER = "other", "Other"


class PropertyStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    ACTIVE = "active", "Active"
    RESERVED = "reserved", "Reserved"
    SOLD = "sold", "Sold"
    RENTED = "rented", "Rented"
    WITHDRAWN = "withdrawn", "Withdrawn"
    ARCHIVED = "archived", "Archived"


class Offer(models.TextChoices):
    SALE = "sale", "For Sale"
    RENT = "rent", "For Rent"


class Property(models.Model):
    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="properties")
    reference = models.CharField(max_length=40, unique=True, help_text="Internal listing reference")
    title = models.CharField(max_length=200)
    title_translations = models.JSONField(default=dict, blank=True)  # {"de": "...", "fr": "..."}
    description = models.TextField(blank=True)
    description_translations = models.JSONField(default=dict, blank=True)

    property_type = models.CharField(max_length=20, choices=PropertyType.choices)
    offer_type = models.CharField(max_length=10, choices=Offer.choices, default=Offer.SALE)
    status = models.CharField(max_length=20, choices=PropertyStatus.choices, default=PropertyStatus.DRAFT)

    # Address
    street = models.CharField(max_length=200, blank=True)
    street_number = models.CharField(max_length=20, blank=True)
    city = models.CharField(max_length=120)
    zip_code = models.CharField(max_length=20)
    region = models.CharField(max_length=120, blank=True)
    country = models.CharField(max_length=2, default="CH")
    latitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    longitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    address_hidden = models.BooleanField(default=False, help_text="Hide street on public listings")

    # Pricing
    price = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=3, default="CHF")
    price_on_request = models.BooleanField(default=False)
    extra_costs = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    deposit = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    # Surface & rooms
    rooms = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    bedrooms = models.PositiveIntegerField(null=True, blank=True)
    bathrooms = models.PositiveIntegerField(null=True, blank=True)
    living_surface = models.PositiveIntegerField(null=True, blank=True, help_text="m²")
    floor_surface = models.PositiveIntegerField(null=True, blank=True, help_text="m²")
    plot_surface = models.PositiveIntegerField(null=True, blank=True, help_text="m²")
    volume = models.PositiveIntegerField(null=True, blank=True, help_text="m³")
    floor = models.IntegerField(null=True, blank=True)
    floors_total = models.PositiveIntegerField(null=True, blank=True)
    year_built = models.PositiveIntegerField(null=True, blank=True)
    year_renovated = models.PositiveIntegerField(null=True, blank=True)

    # Features (flags)
    has_balcony = models.BooleanField(default=False)
    has_terrace = models.BooleanField(default=False)
    has_garden = models.BooleanField(default=False)
    has_garage = models.BooleanField(default=False)
    parking_spaces = models.PositiveIntegerField(default=0)
    has_elevator = models.BooleanField(default=False)
    has_basement = models.BooleanField(default=False)
    is_furnished = models.BooleanField(default=False)
    pets_allowed = models.BooleanField(default=False)
    wheelchair_accessible = models.BooleanField(default=False)

    # Energy
    energy_certificate = models.CharField(max_length=10, blank=True, help_text="A-G")
    heating_type = models.CharField(max_length=80, blank=True)

    # Availability
    available_from = models.DateField(null=True, blank=True)

    # Ownership / assignment
    owner = models.ForeignKey(
        "contacts.Contact",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="owned_properties",
    )
    assigned_agent = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_properties",
    )

    # Project (new-construction grouping)
    project = models.ForeignKey(
        "projects.Project",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="properties",
    )

    # Publication
    is_published = models.BooleanField(default=False)
    published_at = models.DateTimeField(null=True, blank=True)

    # External source (REM / ERP import deduplication key)
    external_id = models.CharField(
        max_length=120,
        blank=True,
        db_index=True,
        help_text="Identifier from an external REM/ERP system; used for deduplication on import.",
    )

    # POI — populated by apps/properties/poi.py on save
    poi_json = models.JSONField(default=dict, blank=True)

    # External links
    youtube_url = models.URLField(max_length=500, blank=True)
    tour_3d_url = models.URLField(max_length=500, blank=True)
    matterport_url = models.URLField(max_length=500, blank=True)

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Properties"
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["status", "offer_type"]),
            models.Index(fields=["agency", "status"]),
            models.Index(fields=["city", "zip_code"]),
        ]

    def __str__(self) -> str:
        return f"{self.reference} — {self.title}"


class PropertyNote(models.Model):
    """Sticky notes attached to a property by agents."""

    NOTE_COLORS = [
        ("yellow", "Yellow"),
        ("blue", "Blue"),
        ("green", "Green"),
        ("pink", "Pink"),
        ("orange", "Orange"),
    ]

    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="notes")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="property_notes",
    )
    body = models.TextField()
    color = models.CharField(max_length=15, choices=NOTE_COLORS, default="yellow")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Property note"
        verbose_name_plural = "Property notes"

    def __str__(self) -> str:
        return f"Note on {self.property.reference} by {self.author}"


class PropertyMedia(models.Model):
    class Kind(models.TextChoices):
        PHOTO = "photo", "Photo"
        FLOORPLAN = "floorplan", "Floor plan"
        DOCUMENT = "document", "Document"
        VIDEO = "video", "Video"
        VIRTUAL_TOUR = "tour", "Virtual tour"

    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="media")
    kind = models.CharField(max_length=15, choices=Kind.choices, default=Kind.PHOTO)
    url = models.URLField(max_length=500)
    title = models.CharField(max_length=200, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["sort_order", "id"]
        verbose_name_plural = "Property media"

    def __str__(self) -> str:
        return f"{self.kind} for {self.property.reference}"


class PortalPublication(models.Model):
    """Tracks publication to external portals like ImmoScout24, Homegate."""

    class Portal(models.TextChoices):
        IMMOSCOUT24 = "immoscout24", "ImmoScout24"
        HOMEGATE = "homegate", "Homegate"
        NEWHOME = "newhome", "Newhome"
        IMMOWELT = "immowelt", "Immowelt"
        WEBSITE = "website", "Agency Website"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PUBLISHED = "published", "Published"
        ERROR = "error", "Error"
        UNPUBLISHED = "unpublished", "Unpublished"

    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="publications")
    portal = models.CharField(max_length=20, choices=Portal.choices)
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.PENDING)
    external_id = models.CharField(max_length=120, blank=True)
    external_url = models.URLField(blank=True)
    last_synced_at = models.DateTimeField(null=True, blank=True)
    error_message = models.TextField(blank=True)

    class Meta:
        unique_together = [("property", "portal")]
        ordering = ["portal"]

    def __str__(self) -> str:
        return f"{self.property.reference} @ {self.portal}"
