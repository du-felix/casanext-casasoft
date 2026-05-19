"""Agentic broker copilot — proposed actions awaiting human approval.

Phase F1: the agent *proposes*, the broker *approves*. Nothing is ever sent
or auto-executed. An approved `draft_reply` materialises a draft Message row
(direction=outbound, status=draft) — still nothing leaves the building.
"""

from django.conf import settings
from django.db import models


class AgentAction(models.Model):
    class Kind(models.TextChoices):
        DRAFT_REPLY = "draft_reply", "Draft reply to inbound email"
        FOLLOWUP_STALE_LEAD = "followup_stale_lead", "Follow up on a stale lead"
        LOG_VIEWING_OUTCOME = "log_viewing_outcome", "Log a completed viewing's outcome"
        REPRICE_SUGGESTION = "reprice_suggestion", "Suggest a price adjustment"
        OWNER_REPORT_DUE = "owner_report_due", "Owner report is due"

    class Status(models.TextChoices):
        PROPOSED = "proposed", "Proposed"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        EXECUTED = "executed", "Executed"
        FAILED = "failed", "Failed"

    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="agent_actions"
    )
    kind = models.CharField(max_length=32, choices=Kind.choices)
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.PROPOSED
    )

    # Loose, schema-less reference to the subject row (no hard FK so the agent
    # can point at any app's model without coupling migrations).
    target_type = models.CharField(max_length=40, blank=True)
    target_id = models.IntegerField(null=True, blank=True)

    payload_json = models.JSONField(default=dict, blank=True)
    rationale = models.TextField(blank=True)
    confidence = models.FloatField(default=0.7)

    created_at = models.DateTimeField(auto_now_add=True)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="agent_decisions",
    )
    executed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["agency", "status", "-created_at"]),
            models.Index(fields=["agency", "kind", "status"]),
        ]

    def __str__(self) -> str:
        return f"{self.kind} ({self.status}) #{self.pk}"


def propose(
    *,
    agency_id: int,
    kind: str,
    target_type: str = "",
    target_id: int | None = None,
    payload: dict | None = None,
    rationale: str = "",
    confidence: float = 0.7,
) -> AgentAction | None:
    """Create a *proposed* AgentAction, skipping exact duplicates.

    "Duplicate" = an already-open (status=proposed) action for the same
    agency + kind + target. Returns the created row, or None if skipped.
    """
    exists = AgentAction.objects.filter(
        agency_id=agency_id,
        kind=kind,
        target_type=target_type,
        target_id=target_id,
        status=AgentAction.Status.PROPOSED,
    ).exists()
    if exists:
        return None
    return AgentAction.objects.create(
        agency_id=agency_id,
        kind=kind,
        target_type=target_type,
        target_id=target_id,
        payload_json=payload or {},
        rationale=rationale,
        confidence=confidence,
        status=AgentAction.Status.PROPOSED,
    )
