"""A2 — centralized activity auto-logging.

Single helper every endpoint calls instead of `ContactActivity.objects.create`
directly, so there is one place to reason about timeline writes. (The full A2
wiring of viewing/message/lead/document endpoints lands with A2; this module
provides the contract B1 hangs off.)

Every successful `log()` also triggers the B1 evolving-buyer-profile refresh
(debounced inside `buyer_profile.maybe_refresh` — only re-derives if the last
refresh is older than `settings.BUYER_PROFILE_REFRESH_HOURS`). Profile refresh
failures never propagate to the caller.
"""

from __future__ import annotations

import logging

from django.utils import timezone

from .models import Contact, ContactActivity

logger = logging.getLogger(__name__)


def log(
    contact_id: int,
    kind: str,
    title: str,
    *,
    body: str = "",
    related_property=None,
    occurred_at=None,
    user=None,
) -> ContactActivity | None:
    """Append a timeline entry and evolve the contact's buyer profile.

    Returns the created `ContactActivity`, or None if the contact is gone.
    """
    contact = Contact.objects.filter(pk=contact_id).first()
    if contact is None:
        return None

    related_property_id = None
    if related_property is not None:
        related_property_id = getattr(related_property, "pk", related_property)

    activity = ContactActivity.objects.create(
        contact=contact,
        user=user if getattr(user, "is_authenticated", False) else None,
        kind=kind,
        title=title[:200],
        body=body,
        related_property_id=related_property_id,
        occurred_at=occurred_at or timezone.now(),
    )

    # B1: evolve the profile (debounced; never breaks the caller).
    try:
        from .buyer_profile import maybe_refresh

        maybe_refresh(contact)
    except Exception:  # noqa: BLE001
        logger.exception("buyer-profile refresh after activity log failed")

    return activity
