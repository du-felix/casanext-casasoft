"""Email/SMS templates and message log."""

import secrets

from django.conf import settings
from django.db import models


def _gen_tracking_id() -> str:
    """Opaque, URL-safe id used in the public open-pixel / click-redirect URLs.

    Not the PK — so the tracking endpoints never leak sequential row ids and
    can't be enumerated.
    """
    return secrets.token_urlsafe(18)


class MessageTemplate(models.Model):
    class Kind(models.TextChoices):
        EMAIL = "email", "Email"
        SMS = "sms", "SMS"
        LETTER = "letter", "Letter (PDF)"
        EXPOSE = "expose", "Exposé / Brochure"

    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="templates")
    name = models.CharField(max_length=200)
    kind = models.CharField(max_length=15, choices=Kind.choices, default=Kind.EMAIL)
    subject = models.CharField(max_length=200, blank=True)
    body = models.TextField()
    language = models.CharField(max_length=8, default="de")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.kind})"


class Message(models.Model):
    class Direction(models.TextChoices):
        OUTBOUND = "outbound", "Outbound"
        INBOUND = "inbound", "Inbound"

    class Channel(models.TextChoices):
        EMAIL = "email", "Email"
        SMS = "sms", "SMS"
        WHATSAPP = "whatsapp", "WhatsApp"
        CALL = "call", "Call"
        LETTER = "letter", "Letter"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        QUEUED = "queued", "Queued"
        SENT = "sent", "Sent"
        DELIVERED = "delivered", "Delivered"
        OPENED = "opened", "Opened"
        FAILED = "failed", "Failed"

    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="messages")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="messages"
    )
    contact = models.ForeignKey(
        "contacts.Contact", on_delete=models.SET_NULL, null=True, blank=True, related_name="messages"
    )
    related_property = models.ForeignKey(
        "properties.Property", on_delete=models.SET_NULL, null=True, blank=True
    )
    template = models.ForeignKey(
        MessageTemplate, on_delete=models.SET_NULL, null=True, blank=True
    )

    direction = models.CharField(max_length=10, choices=Direction.choices, default=Direction.OUTBOUND)
    channel = models.CharField(max_length=10, choices=Channel.choices, default=Channel.EMAIL)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT)

    subject = models.CharField(max_length=200, blank=True)
    body = models.TextField(blank=True)
    to_address = models.CharField(max_length=200, blank=True)
    from_address = models.CharField(max_length=200, blank=True)

    # Campaign linkage — null for one-off messages (replies, auto-drafts).
    campaign = models.ForeignKey(
        "Campaign", on_delete=models.CASCADE, null=True, blank=True, related_name="messages"
    )

    sent_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    opened_at = models.DateTimeField(null=True, blank=True)
    clicked_at = models.DateTimeField(null=True, blank=True)

    # Opaque id embedded in the open-pixel / click-redirect URLs. Set on every
    # outbound message so engagement can be attributed without exposing the PK.
    tracking_id = models.CharField(
        max_length=48, unique=True, default=_gen_tracking_id
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["agency", "channel"]),
            models.Index(fields=["contact", "-created_at"]),
            models.Index(fields=["campaign"]),
        ]

    def __str__(self) -> str:
        return f"{self.channel} → {self.to_address or '?'} ({self.status})"


class Campaign(models.Model):
    """Mass-mailing / outreach campaign."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        SCHEDULED = "scheduled", "Scheduled"
        SENDING = "sending", "Sending"
        SENT = "sent", "Sent"
        ARCHIVED = "archived", "Archived"

    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="campaigns")
    name = models.CharField(max_length=200)
    template = models.ForeignKey(MessageTemplate, on_delete=models.SET_NULL, null=True, blank=True)
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.DRAFT)

    # Generated / editable content. Body supports {{first_name}} / {{last_name}}
    # / {{property_title}} merge fields, resolved per recipient at send time.
    subject = models.CharField(max_length=200, blank=True)
    body = models.TextField(blank=True)
    # Free-text targeting brief fed to the CAMPAIGN prompt.
    audience = models.CharField(max_length=300, blank=True)
    goal = models.CharField(max_length=300, blank=True)
    language = models.CharField(max_length=8, default="de")
    related_property = models.ForeignKey(
        "properties.Property", on_delete=models.SET_NULL, null=True, blank=True
    )
    # Recipient targeting snapshot (kind / tag / city), applied at send time.
    recipient_filter = models.JSONField(default=dict, blank=True)

    scheduled_at = models.DateTimeField(null=True, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    recipient_count = models.PositiveIntegerField(default=0)
    sent_count = models.PositiveIntegerField(default=0)
    opened_count = models.PositiveIntegerField(default=0)
    clicked_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return self.name


class EmailMessage(models.Model):
    """An inbound (or sent) email shown in the Unified Inbox.

    Until a real IMAP / Gmail / M365 adapter is wired, rows here are produced
    by the seed command (`seed_data --reset`) from existing contacts. The data
    contract is what the inbox UI reads — so the IMAP adapter just needs to
    persist matching rows when it lands.
    """

    class Folder(models.TextChoices):
        INBOX = "inbox", "Inbox"
        SENT = "sent", "Sent"
        DRAFT = "draft", "Draft"
        ARCHIVED = "archived", "Archived"
        TRASH = "trash", "Trash"

    class Channel(models.TextChoices):
        EMAIL = "email", "Email"
        SMS = "sms", "SMS"
        PORTAL = "portal", "Portal inquiry"

    class Intent(models.TextChoices):
        VIEWING = "viewing", "Viewing request"
        PRICE = "price", "Price question"
        GENERAL = "general", "General"
        URGENT = "urgent", "Urgent"
        SPAM = "spam", "Spam"

    agency = models.ForeignKey("agencies.Agency", on_delete=models.CASCADE, related_name="inbox")
    folder = models.CharField(max_length=15, choices=Folder.choices, default=Folder.INBOX)
    channel = models.CharField(max_length=15, choices=Channel.choices, default=Channel.EMAIL)

    contact = models.ForeignKey(
        "contacts.Contact", on_delete=models.SET_NULL, null=True, blank=True, related_name="inbox_messages"
    )
    related_property = models.ForeignKey(
        "properties.Property", on_delete=models.SET_NULL, null=True, blank=True
    )

    thread_id = models.CharField(max_length=120, blank=True, db_index=True)
    # RFC822 Message-ID of the source email — used to dedupe on re-scan so an
    # archive backfill is idempotent. Blank for seeded / synthetic rows.
    source_message_id = models.CharField(max_length=400, blank=True, db_index=True)
    # Surfaced by the archive scan: this row resurrected a dormant contact/lead.
    is_recovered = models.BooleanField(default=False)
    from_name = models.CharField(max_length=200, blank=True)
    from_address = models.CharField(max_length=200, blank=True)
    subject = models.CharField(max_length=400, blank=True)
    body_text = models.TextField(blank=True)
    body_html = models.TextField(blank=True)

    intent = models.CharField(max_length=15, choices=Intent.choices, default=Intent.GENERAL)
    ai_summary = models.CharField(max_length=400, blank=True)
    portal_source = models.CharField(max_length=60, blank=True)

    received_at = models.DateTimeField()
    read = models.BooleanField(default=False)
    starred = models.BooleanField(default=False)
    replied = models.BooleanField(default=False)
    # Set by the A3 auto-responder when it has generated a draft reply for this
    # message. The inbox surfaces an "AI auto-drafted" badge + the draft inline.
    auto_drafted = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-received_at"]
        indexes = [
            models.Index(fields=["agency", "folder", "-received_at"]),
            models.Index(fields=["contact"]),
        ]

    def __str__(self) -> str:
        return f"{self.from_name or self.from_address}: {self.subject[:60]}"


class AutoResponderRule(models.Model):
    """A per-intent auto-responder policy (A3).

    One rule per (agency, intent). When `enabled`, an inbound message whose
    classified `intent` matches generates an AI draft reply grounded in the
    linked property/contact. When `auto_send` is also on AND an email adapter
    is configured, the draft is enqueued to send; otherwise it stays a draft
    the broker reviews in the inbox.
    """

    # Mirrors EmailMessage.Intent so a rule maps 1:1 onto classified intents.
    INTENT_CHOICES = EmailMessage.Intent.choices

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="autoresponder_rules"
    )
    intent = models.CharField(max_length=15, choices=INTENT_CHOICES)
    enabled = models.BooleanField(default=False)
    auto_send = models.BooleanField(default=False)
    template = models.ForeignKey(
        MessageTemplate, on_delete=models.SET_NULL, null=True, blank=True
    )
    tone = models.CharField(max_length=40, default="professional")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["intent"]
        constraints = [
            models.UniqueConstraint(
                fields=["agency", "intent"], name="uniq_autoresponder_agency_intent"
            )
        ]

    def __str__(self) -> str:
        return f"AutoResponder[{self.agency_id}/{self.intent}] enabled={self.enabled}"
