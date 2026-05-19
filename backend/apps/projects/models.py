"""Projects (new-construction) module — CASAONE parity."""

from django.db import models


class ProjectStatus(models.TextChoices):
    PLANNING = "planning", "Planning"
    UNDER_CONSTRUCTION = "under_construction", "Under construction"
    COMPLETED = "completed", "Completed"
    ON_HOLD = "on_hold", "On hold"
    CANCELLED = "cancelled", "Cancelled"


class Project(models.Model):
    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="projects"
    )
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=120, unique=True)
    description = models.TextField(blank=True)

    # Address
    address = models.CharField(max_length=300, blank=True)
    city = models.CharField(max_length=120, blank=True)
    zip_code = models.CharField(max_length=20, blank=True)
    country = models.CharField(max_length=2, default="CH")

    status = models.CharField(
        max_length=25, choices=ProjectStatus.choices, default=ProjectStatus.PLANNING
    )

    # Developer / contact
    developer_contact = models.ForeignKey(
        "contacts.Contact",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="developed_projects",
    )

    completion_date = models.DateField(null=True, blank=True)
    total_units = models.PositiveIntegerField(default=0)

    # Branding / media (JSON blob: {logo_url, hero_url, brand_color, ...})
    branding_json = models.JSONField(default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        verbose_name = "Project"
        verbose_name_plural = "Projects"

    def __str__(self) -> str:
        return self.name
