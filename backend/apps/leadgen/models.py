"""Owner lead-gen suite (≈ CASALEAD) — landing pages, magnets, funnels.

Models in this app are self-contained and add no FK cycles to existing apps.
FKs point outward (Agency, Contact, Lead) but never create circular imports.
"""

from django.db import models


class LeadMagnet(models.Model):
    """A downloadable asset or inline tool that captures contact details.

    ``kind`` drives the public-facing widget:
    - guide: a PDF download link
    - valuation: valuation request form (shows IntegrationGate if IAZI not configured)
    - quiz: multi-step questionnaire

    Real delivery is gated: a guide needs a ``file`` or ``url``; a valuation
    needs the IAZI adapter; a quiz uses ``steps_json``.
    """

    class Kind(models.TextChoices):
        GUIDE = "guide", "Downloadable Guide"
        VALUATION = "valuation", "Valuation Widget"
        QUIZ = "quiz", "Quiz / Questionnaire"

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="lead_magnets"
    )
    kind = models.CharField(max_length=15, choices=Kind.choices, default=Kind.GUIDE)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    # For kind=guide: the downloadable asset (file upload OR external URL).
    file = models.FileField(upload_to="lead_magnets/", blank=True, null=True)
    url = models.URLField(blank=True)
    # For kind=quiz: list of {question, answers:[]} dicts.
    steps_json = models.JSONField(default=list, blank=True)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["agency", "active"])]

    def __str__(self) -> str:
        return f"{self.title} ({self.kind})"


class LandingPage(models.Model):
    """A public landing page composed of blocks, optionally tied to a LeadMagnet.

    Rendered server-side via Django views at
    ``/a/<agency_slug>/lp/<landing_slug>/`` so it is crawlable and gets GEO
    benefits.  The ``blocks_json`` list drives the layout; each block is a
    dict with a ``type`` key (hero | text | cta | magnet | testimonial).
    """

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="landing_pages"
    )
    slug = models.SlugField(max_length=80)
    title = models.CharField(max_length=200)
    # AI content: other team (see G4 spec) — blocks_json is authored manually
    # or via an AI draft endpoint added by the AI team later.
    blocks_json = models.JSONField(default=list, blank=True)
    lead_magnet = models.ForeignKey(
        LeadMagnet,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="landing_pages",
    )
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        unique_together = [("agency", "slug")]
        indexes = [models.Index(fields=["agency", "active"])]

    def __str__(self) -> str:
        return f"{self.title} ({self.slug})"


class LeadCapture(models.Model):
    """One captured lead from a public landing page.

    Mirrors the F3 concierge capture pattern: creates (or links) a real
    ``Lead(source=website)`` in the existing pipeline and stores which page
    + magnet triggered the capture so the agent can see the origin.
    """

    landing_page = models.ForeignKey(
        LandingPage, on_delete=models.CASCADE, related_name="captures"
    )
    lead = models.ForeignKey(
        "leads.Lead",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="leadgen_captures",
    )
    # Denormalised for reporting (page may be deleted).
    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="lead_captures"
    )
    magnet_kind = models.CharField(max_length=15, blank=True)
    # Whatever the visitor submitted on the form.
    form_data = models.JSONField(default=dict, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["agency", "-created_at"])]

    def __str__(self) -> str:
        return f"Capture for {self.landing_page_id} ({self.created_at})"


class Funnel(models.Model):
    """An email drip funnel.

    ``trigger`` is a short identifier (e.g. "landing_page_submit",
    "lead_magnet_download") that the application code matches when deciding
    to enrol a new contact.

    ``steps_json`` is a list of dicts:
    ``[{"delay_days": 0, "template_id": 5, "subject": "...", "body": "..."}]``
    When ``template_id`` is set the template body is used; otherwise the
    inline ``body`` is used (allows ad-hoc funnels without creating a template
    first).

    Real send goes through the A5 communications.Message send path (which
    honours the email-adapter gate — draft if not configured, real send when
    an SMTP/Gmail adapter is wired).
    """

    class Trigger(models.TextChoices):
        LANDING_SUBMIT = "landing_page_submit", "Landing page submission"
        MAGNET_DOWNLOAD = "lead_magnet_download", "Lead magnet download"
        MANUAL = "manual", "Manual enrolment"

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="funnels"
    )
    name = models.CharField(max_length=200)
    trigger = models.CharField(
        max_length=30, choices=Trigger.choices, default=Trigger.LANDING_SUBMIT
    )
    steps_json = models.JSONField(default=list, blank=True)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class FunnelRun(models.Model):
    """One contact's journey through a Funnel.

    ``step_index`` is the 0-based index into ``Funnel.steps_json`` of the
    step that was last *sent* (or -1 if the run has not started yet).
    ``next_at`` is when the NEXT step should fire.

    ``status`` lifecycle:
    - active: running normally (next_at is set)
    - completed: all steps sent
    - paused: manually paused by the agent
    - failed: a send error prevented continuation
    """

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        PAUSED = "paused", "Paused"
        FAILED = "failed", "Failed"

    funnel = models.ForeignKey(
        Funnel, on_delete=models.CASCADE, related_name="runs"
    )
    contact = models.ForeignKey(
        "contacts.Contact", on_delete=models.CASCADE, related_name="funnel_runs"
    )
    # Denormalised for faster queries on the agency dashboard.
    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="funnel_runs"
    )
    step_index = models.IntegerField(default=-1)
    status = models.CharField(
        max_length=15, choices=Status.choices, default=Status.ACTIVE
    )
    next_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["agency", "status", "next_at"]),
            models.Index(fields=["funnel", "status"]),
        ]

    def __str__(self) -> str:
        return f"Run {self.id}: funnel={self.funnel_id} contact={self.contact_id} step={self.step_index}"
