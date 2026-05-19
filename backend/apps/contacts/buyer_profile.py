"""B1 — Evolving AI buyer profiles.

`refresh(contact)` gathers everything we know about how a contact has
*behaved* (activity timeline, email history, viewings, explicit search
profiles, cross-listing inquiries from B2), asks the LLM to distil it via the
`BUYER_PROFILE` prompt, and upserts a `BuyerProfile` row.

It is debounced: callers (the A2 auto-logging helper) invoke
`maybe_refresh(contact)` on every new activity, which no-ops when a
fresh-enough profile already exists (`settings.BUYER_PROFILE_REFRESH_HOURS`).
The endpoint can force a refresh.

Degrades safely: if no AI credential is configured the call is skipped and the
existing profile (if any) is left untouched — no crash, no partial write.
"""

from __future__ import annotations

import json
import logging
from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.utils import timezone

from apps.ai.prompts import BUYER_PROFILE
from apps.ai.services import chat, resolve_client

from .models import BuyerProfile, Contact

logger = logging.getLogger(__name__)

# How many of each signal source to feed the model. Keeps the prompt bounded.
_MAX_ACTIVITIES = 40
_MAX_EMAILS = 25
_MAX_VIEWINGS = 25


def _decimal_or_none(value) -> Decimal | None:
    if value in (None, "", False):
        return None
    try:
        d = Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError):
        return None
    if d <= 0:
        return None
    # Guard against the model returning absurd figures.
    if d > Decimal("100000000"):
        return None
    return d


def _gather_context(contact: Contact) -> tuple[str, dict]:
    """Build the user-message text + a structured snapshot of raw signals.

    The snapshot is stored on `signals_json` even when AI is unavailable so
    the cross-listing data (B2) is still queryable.
    """
    from apps.communications.models import EmailMessage  # local: avoid app-load cycle

    lines: list[str] = []

    # 1. Explicit wish-lists
    sps = list(contact.search_profiles.all())
    if sps:
        lines.append("EXPLICIT WISH-LISTS:")
        for sp in sps:
            lines.append(
                f"- '{sp.title}' ({'active' if sp.is_active else 'paused'}): "
                f"types={sp.property_types or 'any'}, offer={sp.offer_type or 'any'}, "
                f"cities={sp.cities or 'any'}, price {sp.min_price or '?'}–{sp.max_price or '?'}, "
                f"rooms {sp.min_rooms or '?'}–{sp.max_rooms or '?'}, "
                f"surface {sp.min_living_surface or '?'}–{sp.max_living_surface or '?'} m², "
                f"features={sp.required_features or '—'}. notes: {(sp.notes or '')[:200]}"
            )

    # 2. Activity timeline
    activities = list(contact.activities.all()[:_MAX_ACTIVITIES])
    if activities:
        lines.append("\nACTIVITY TIMELINE (most recent first):")
        for a in activities:
            prop = (
                f" [re: {a.related_property.title}]"
                if a.related_property_id and a.related_property
                else ""
            )
            lines.append(
                f"- {a.occurred_at:%Y-%m-%d} {a.kind}: {a.title}{prop}"
                + (f" — {a.body[:200]}" if a.body else "")
            )

    # 3. Email history (B2 links these via EmailMessage.contact)
    emails = list(
        EmailMessage.objects.filter(contact=contact)
        .select_related("related_property")
        .order_by("-received_at")[:_MAX_EMAILS]
    )
    cross_listings: list[str] = []
    if emails:
        lines.append("\nEMAIL / INQUIRY HISTORY:")
        for e in emails:
            listing = ""
            if e.related_property_id and e.related_property:
                listing = f" [listing: {e.related_property.title}]"
                if e.related_property.title not in cross_listings:
                    cross_listings.append(e.related_property.title)
            lines.append(
                f"- {e.received_at:%Y-%m-%d} {e.folder}/{e.intent}: "
                f"{e.subject}{listing} — {(e.body_text or '')[:200]}"
            )

    # 4. Viewings attended
    try:
        from apps.viewings.models import Viewing

        viewings = list(
            Viewing.objects.filter(contact=contact)
            .select_related("property")
            .order_by("-scheduled_at")[:_MAX_VIEWINGS]
        )
    except Exception:  # noqa: BLE001 — viewings app shape may differ; never block
        viewings = []
    if viewings:
        lines.append("\nVIEWINGS:")
        for v in viewings:
            ptitle = v.property.title if getattr(v, "property_id", None) and v.property else "?"
            when = getattr(v, "scheduled_at", None)
            status = getattr(v, "status", "")
            lines.append(
                f"- {when:%Y-%m-%d} {ptitle} (status={status})"
                if when
                else f"- {ptitle} (status={status})"
            )
            if v.property_id and v.property and v.property.title not in cross_listings:
                cross_listings.append(v.property.title)

    snapshot = {
        "search_profiles": len(sps),
        "activities": len(activities),
        "emails": len(emails),
        "viewings": len(viewings),
        "cross_listings": cross_listings,
    }
    return "\n".join(lines).strip(), snapshot


def _is_fresh(profile: BuyerProfile | None) -> bool:
    if profile is None or profile.refreshed_at is None:
        return False
    hours = getattr(settings, "BUYER_PROFILE_REFRESH_HOURS", 12)
    if hours <= 0:
        return False
    return timezone.now() - profile.refreshed_at < timedelta(hours=hours)


def maybe_refresh(contact: Contact) -> BuyerProfile | None:
    """Debounced entrypoint — called from the A2 auto-logging helper.

    No-ops (returns the existing profile) when a fresh-enough one exists, so a
    burst of activity doesn't hammer the LLM. Never raises.
    """
    profile = BuyerProfile.objects.filter(contact=contact).first()
    if _is_fresh(profile):
        return profile
    try:
        return refresh(contact)
    except Exception:  # noqa: BLE001 — auto-logging must never break the caller
        logger.exception("BuyerProfile maybe_refresh failed for contact %s", contact.pk)
        return profile


def refresh(contact: Contact, *, force: bool = False) -> BuyerProfile | None:
    """Re-derive and upsert this contact's BuyerProfile.

    Returns the profile (existing one untouched if AI is unavailable), or
    None when there's no signal at all and no prior profile.
    """
    context_text, snapshot = _gather_context(contact)
    existing = BuyerProfile.objects.filter(contact=contact).first()

    resolved = resolve_client(contact.agency_id)
    if resolved is None:
        # No AI configured. Still persist the raw cross-listing snapshot so
        # B2's signal is queryable; leave the AI-derived fields as-is.
        if existing:
            sig = dict(existing.signals_json or {})
            sig["snapshot"] = snapshot
            existing.signals_json = sig
            existing.save(update_fields=["signals_json", "updated_at"])
            return existing
        if not context_text:
            return None
        return BuyerProfile.objects.create(
            contact=contact,
            summary="",
            signals_json={"snapshot": snapshot},
            confidence=0.0,
            refreshed_at=None,  # not a real (AI) refresh
        )

    if not context_text:
        # Nothing to reason about yet.
        return existing

    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": BUYER_PROFILE},
                {
                    "role": "user",
                    "content": (
                        f"Buyer: {contact.display_name} "
                        f"(kind={contact.kind}, language={contact.language}).\n\n"
                        f"{context_text[:12000]}"
                    ),
                },
            ],
            max_tokens=700,
            temperature=0.2,
            response_format={"type": "json_object"},
        )
    except Exception:  # noqa: BLE001
        logger.exception("BuyerProfile chat() failed for contact %s", contact.pk)
        return existing

    try:
        data = json.loads(content)
    except json.JSONDecodeError:
        start, end = content.find("{"), content.rfind("}")
        try:
            data = json.loads(content[start : end + 1]) if 0 <= start < end else {}
        except json.JSONDecodeError:
            data = {}

    summary = (data.get("summary") or "").strip()
    budget = _decimal_or_none(data.get("budget_estimate"))
    try:
        confidence = float(data.get("confidence") or 0.0)
    except (TypeError, ValueError):
        confidence = 0.0
    confidence = max(0.0, min(1.0, confidence))

    signals = {
        "needs": data.get("needs") or [],
        "concerns": data.get("concerns") or [],
        "budget_flex": data.get("budget_flex") or "unknown",
        "intent": data.get("intent") or "unknown",
        "cross_listing_interest": data.get("cross_listing_interest")
        or snapshot["cross_listings"],
        "snapshot": snapshot,
        "model": meta.get("model", ""),
    }

    profile, _ = BuyerProfile.objects.update_or_create(
        contact=contact,
        defaults={
            "summary": summary,
            "signals_json": signals,
            "budget_estimate": budget,
            "confidence": confidence,
            "refreshed_at": timezone.now(),
        },
    )
    return profile
