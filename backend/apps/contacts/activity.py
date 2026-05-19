"""Centralized contact-activity logging (A2) + B1 buyer-profile evolution.

Before this, ContactActivity rows were only ever created from the explicit
`POST /contacts/{id}/activities` endpoint, so a contact's timeline missed the
things that actually happened to them (viewings, replies, stage changes,
documents). This single helper is called from those endpoints so the timeline
reflects reality (the A2 roadmap item). Callers should never construct
`ContactActivity` by hand for auto-logged events; go through `log()` so the
dedup / idempotency rule lives in one place.

It is also the hook point the AI agents extend: B1 buyer-profile refresh and
F5 outcome capture subscribe to "an activity just happened" here rather than
sprinkling logic across endpoints. Every *new* activity also triggers the B1
evolving-buyer-profile refresh (debounced inside `buyer_profile.maybe_refresh`
— only re-derives if the last refresh is older than
`settings.BUYER_PROFILE_REFRESH_HOURS`). Profile refresh failures never
propagate to the caller.

`ContactActivity` is reused as-is — no new model, no migration.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta

from django.utils import timezone

from .models import ContactActivity

logger = logging.getLogger(__name__)

# Optional post-log subscribers (e.g. B1 buyer-profile refresh / F5 outcome
# capture). Each is called as fn(activity) and must never raise into the
# request path.
_subscribers: list = []

# How close (in time) two identical rows have to be before we treat the
# second one as a duplicate and skip it. Auto-logging fires on rapid
# create/update churn (e.g. a viewing saved twice in a row), so a short
# window keeps the timeline clean without hiding genuinely repeated actions.
_DEDUP_WINDOW = timedelta(minutes=10)


def subscribe(fn) -> None:
    _subscribers.append(fn)


def log(
    contact_id: int | None,
    kind: str,
    title: str,
    *,
    body: str = "",
    related_property_id: int | None = None,
    related_property=None,
    occurred_at: datetime | str | None = None,
    user=None,
) -> ContactActivity | None:
    """Append a timeline entry. No-ops (returns None) when there is no contact.

    Idempotent-ish: if an identical activity (same contact + kind + title +
    related property) was logged within `_DEDUP_WINDOW`, the existing row is
    returned instead of inserting a duplicate. Safe to call from any endpoint;
    a falsy `contact_id` is a no-op (returns ``None``) so call sites don't
    have to guard nullable contacts themselves.

    Never raises into the caller — an audit-log failure must not break the
    business action that triggered it. On a genuinely new row, the contact's
    B1 buyer profile is refreshed (debounced; failures are swallowed and never
    break the caller).

    Args:
        contact_id: target contact PK (``None`` / 0 → no-op).
        kind: one of ``ContactActivity.Kind`` values.
        title: short headline shown on the timeline.
        body: optional longer description.
        related_property_id: a `Property` PK (optional).
        related_property: a `Property` instance or its PK (optional;
            alternative to ``related_property_id``).
        occurred_at: when the event happened; defaults to now. Accepts a
            datetime or an ISO string.
        user: the acting `User` (optional; nullable on the model).
    """
    if not contact_id:
        return None

    # Accept either an explicit `related_property_id` (HEAD call sites) or a
    # `related_property` instance/PK (calm-spark call sites).
    if related_property_id is None and related_property is not None:
        related_property_id = (
            related_property.pk
            if hasattr(related_property, "pk")
            else related_property
        )

    if occurred_at is None:
        occurred_at = timezone.now()

    # Dedup window only applies to datetime occurrences (the common path —
    # callers either pass `None` or a real datetime). An explicit ISO string
    # is rare and treated as intentional, so we skip the lookup for it.
    if isinstance(occurred_at, datetime):
        since = occurred_at - _DEDUP_WINDOW
        existing = (
            ContactActivity.objects.filter(
                contact_id=contact_id,
                kind=kind,
                title=title,
                related_property_id=related_property_id,
                occurred_at__gte=since,
                occurred_at__lte=occurred_at + _DEDUP_WINDOW,
            )
            .order_by("-occurred_at")
            .first()
        )
        if existing is not None:
            return existing

    try:
        activity = ContactActivity.objects.create(
            contact_id=contact_id,
            user=user
            if (
                user is not None
                and (
                    getattr(user, "is_authenticated", False)
                    or getattr(user, "pk", None)
                )
            )
            else None,
            kind=kind,
            title=title[:200],
            body=body,
            related_property_id=related_property_id,
            occurred_at=occurred_at,
        )
    except Exception:
        return None

    # Post-log subscribers (HEAD: B1 buyer-profile refresh / F5 outcome).
    for fn in _subscribers:
        try:
            fn(activity)
        except Exception:
            pass

    # B1: evolve the buyer profile (debounced; never breaks the caller).
    try:
        from .buyer_profile import maybe_refresh

        maybe_refresh(activity.contact)
    except Exception:  # noqa: BLE001
        logger.exception("buyer-profile refresh after activity log failed")

    return activity
