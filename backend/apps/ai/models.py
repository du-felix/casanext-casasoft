"""Audit + usage stats for AI calls.

One row per completion. Feeds the AI Atelier KPI cards (replaces hardcoded
'14.2h saved' literals with real counts) and gives the agency an audit trail.
"""

from django.db import models


class AIRequestLog(models.Model):
    agency = models.ForeignKey(
        "agencies.Agency", on_delete=models.CASCADE, related_name="ai_logs", null=True
    )
    user = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, related_name="ai_logs", null=True, blank=True
    )
    endpoint = models.CharField(max_length=60)
    model = models.CharField(max_length=80, blank=True)
    source = models.CharField(max_length=20, blank=True)  # "agency" | "platform"
    prompt_tokens = models.PositiveIntegerField(default=0)
    completion_tokens = models.PositiveIntegerField(default=0)
    latency_ms = models.PositiveIntegerField(default=0)
    ok = models.BooleanField(default=True)
    error = models.CharField(max_length=400, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["agency", "endpoint", "-created_at"])]


class MatchSuggestion(models.Model):
    """A computed match between a property and a buyer's search profile.

    Produced by the /api/ai/match-buyer endpoint. Score is deterministic
    (overlap of hard filters). Rationale is filled by the LLM when configured.
    """

    property = models.ForeignKey(
        "properties.Property", on_delete=models.CASCADE, related_name="match_suggestions"
    )
    contact = models.ForeignKey(
        "contacts.Contact", on_delete=models.CASCADE, related_name="match_suggestions"
    )
    search_profile = models.ForeignKey(
        "contacts.SearchProfile",
        on_delete=models.CASCADE,
        related_name="match_suggestions",
        null=True,
        blank=True,
    )
    score = models.PositiveIntegerField()  # 0-100
    rationale = models.TextField(blank=True)
    notified = models.BooleanField(default=False)
    dismissed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-score", "-created_at"]
        unique_together = [("property", "contact", "search_profile")]
        indexes = [models.Index(fields=["property", "-score"])]
