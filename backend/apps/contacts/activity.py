"""Centralized contact-activity logging.

Before this, ContactActivity rows were only ever created from the explicit
`POST /contacts/{id}/activities` endpoint, so a contact's timeline missed the
things that actually happened to them (viewings, replies, stage changes,
documents). This single helper is called from those endpoints so the timeline
reflects reality.

It is also the hook point the AI agents extend: B1 buyer-profile refresh and
F5 outcome capture subscribe to "an activity just happened" here rather than
sprinkling logic across endpoints.
"""

from __future__ import annotations

from django.utils import timezone

from .models import ContactActivity

# Optional post-log subscribers (e.g. B1 buyer-profile refresh). Each is
# called as fn(activity) and must never raise into the request path.
_subscribers: list = []


def subscribe(fn) -> None:
    _subscribers.append(fn)


def log(
    contact_id: int | None,
    kind: str,
    title: str,
    *,
    body: str = "",
    related_property_id: int | None = None,
    occurred_at=None,
    user=None,
) -> ContactActivity | None:
    """Append a timeline entry. No-ops (returns None) when there is no contact.

    Never raises into the caller — an audit-log failure must not break the
    business action that triggered it.
    """
    if not contact_id:
        return None
    try:
        activity = ContactActivity.objects.create(
            contact_id=contact_id,
            user=user if (user is not None and getattr(user, "is_authenticated", False)) else None,
            kind=kind,
            title=title[:200],
            body=body,
            related_property_id=related_property_id,
            occurred_at=occurred_at or timezone.now(),
        )
    except Exception:
        return None
    for fn in _subscribers:
        try:
            fn(activity)
        except Exception:
            pass
    return activity
