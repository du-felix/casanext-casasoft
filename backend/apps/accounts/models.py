"""User and authentication models."""

from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Custom user model — agents, brokers, admins."""

    class Role(models.TextChoices):
        ADMIN = "admin", "Admin"
        BROKER = "broker", "Broker / Lead Agent"
        AGENT = "agent", "Agent"
        ASSISTANT = "assistant", "Assistant"
        VIEWER = "viewer", "Viewer (read-only)"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.AGENT)
    agency = models.ForeignKey(
        "agencies.Agency",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="members",
    )
    phone = models.CharField(max_length=40, blank=True)
    job_title = models.CharField(max_length=120, blank=True)
    avatar_url = models.URLField(blank=True)
    locale = models.CharField(max_length=8, default="en")
    timezone = models.CharField(max_length=64, default="Europe/Zurich")

    # Notifications preferences
    notify_email = models.BooleanField(default=True)
    notify_sms = models.BooleanField(default=False)
    notify_in_app = models.BooleanField(default=True)

    # 2FA — TOTP (RFC 6238)
    two_factor_enabled = models.BooleanField(default=False)
    totp_secret = models.CharField(max_length=64, blank=True, default="")
    totp_enabled = models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    class Meta:
        ordering = ["last_name", "first_name"]

    def __str__(self) -> str:
        return self.get_full_name() or self.email

    @property
    def display_name(self) -> str:
        return self.get_full_name() or self.email.split("@")[0]
