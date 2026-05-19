"""Centralised activity auto-logging (A2) + B1 buyer-profile evolution.

Single place that writes `ContactActivity` rows from across the codebase
(viewings, message replies, lead-stage changes, documents — the A2 roadmap
item). Callers should never construct `ContactActivity` by hand for
auto-logged events; go through `log()` so the dedup / idempotency rule lives
in one place.

Every *new* activity also triggers the B1 evolving-buyer-profile refresh
(debounced inside `buyer_profile.maybe_refresh` — only re-derives if the last
refresh is older than `settings.BUYER_PROFILE_REFRESH_HOURS`). Profile refresh
failures never propagate to the caller.

`ContactActivity` is reused as-is — no new model, no migration.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta

from django.utils import timezone

from .models import ContactActivity

logger = logging.getLogger(__name__)

# How close (in time) two identical rows have to be before we treat the
# second one as a duplicate and skip it. Auto-logging fires on rapid
# create/update churn (e.g. a viewing saved twice in a row), so a short
# window keeps the timeline clean without hiding genuinely repeated actions.
_DEDUP_WINDOW = timedelta(minutes=10)


def log(
    contact_id: int | None,
    kind: str,
    title: str,
    body: str = "",
    related_property=None,
    occurred_at: datetime | str | None = None,
    user=None,
) -> ContactActivity | None:
    """Create a `ContactActivity` row for `contact_id`.

    Idempotent-ish: if an identical activity (same contact + kind + title +
    related property) was logged within `_DEDUP_WINDOW`, the existing row is
    returned instead of inserting a duplicate. Safe to call from any endpoint;
    a falsy `contact_id` is a no-op (returns ``None``) so call sites don't
    have to guard nullable contacts themselves.

    On a genuinely new row, the contact's B1 buyer profile is refreshed
    (debounced; failures are swallowed and never break the caller).

    Args:
        contact_id: target contact PK (``None`` / 0 → no-op).
        kind: one of ``ContactActivity.Kind`` values.
        title: short headline shown on the timeline.
        body: optional longer description.
        related_property: a `Property` instance or its PK (optional).
        occurred_at: when the event happened; defaults to now. Accepts a
            datetime or an ISO string.
        user: the acting `User` (optional; nullable on the model).
    """
    if not contact_id:
        return None

    if occurred_at is None:
        occurred_at = timezone.now()

    related_property_id = (
        related_property.pk
        if related_property is not None and hasattr(related_property, "pk")
        else related_property
    )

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

    activity = ContactActivity.objects.create(
        contact_id=contact_id,
        user=user if (user is not None and getattr(user, "pk", None)) else None,
        kind=kind,
        title=title,
        body=body,
        related_property_id=related_property_id,
        occurred_at=occurred_at,
    )

    # B1: evolve the buyer profile (debounced; never breaks the caller).
    try:
        from .buyer_profile import maybe_refresh

        maybe_refresh(activity.contact)
    except Exception:  # noqa: BLE001
        logger.exception("buyer-profile refresh after activity log failed")

    return activity
