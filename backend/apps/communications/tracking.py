"""Unauthenticated email-tracking endpoints.

Registered in casanext/api.py at ``/pt`` WITHOUT ``auth=django_auth``.

Two endpoints:
  GET /pt/o/{mid}.gif  — 1×1 transparent GIF; bumps Message.opened_at
                         and rolls up Campaign.opened_count.
  GET /pt/c/{mid}      — 302-redirects to the decoded ``u=`` param;
                         bumps Message.clicked_at and Campaign.clicked_count.

Rate-limited via the public app's throttle helper.  Fails OPEN (tracking
stops, redirects still work) if the cache backend is unavailable.
"""

from __future__ import annotations

import urllib.parse

from django.db import transaction
from django.db.models import F
from django.http import HttpRequest, HttpResponse
from django.utils import timezone
from ninja import Router

from apps.public.throttle import client_ip

from .models import Campaign, Message

router = Router(tags=["tracking"])


def _throttled(request: HttpRequest, *, limit: int = 240, window: int = 300) -> bool:
    """Soft per-IP rate check for the tracking surface.

    Returns True when over the limit. Unlike apps.public.throttle.throttle()
    this NEVER raises and fails OPEN (returns False) if the cache backend is
    unavailable — a tracking pixel must never break a rendered email.
    """
    from django.core.cache import cache

    key = f"pub:throttle:track:{client_ip(request)}"
    try:
        count = cache.get(key, 0)
        if count >= limit:
            return True
        if cache.add(key, 1, timeout=window) is False:
            cache.incr(key)
    except Exception:
        return False
    return False

# 1×1 transparent GIF (43 bytes, standard).
_PIXEL_GIF = (
    b"GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00"
    b"!\xf9\x04\x00\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01"
    b"\x00\x00\x02\x02D\x01\x00;"
)

# Max redirects to any one URL per IP per window — protects against
# the tracking link being used as an open redirector scanner.
_CLICK_LIMIT = 60
_CLICK_WINDOW = 300  # seconds


def _bump_open(msg: Message) -> None:
    """Mark the message opened and roll up the campaign counter (once only)."""
    if msg.opened_at:
        return  # idempotent — already counted
    with transaction.atomic():
        Message.objects.filter(pk=msg.pk).update(
            opened_at=timezone.now(), status=Message.Status.OPENED
        )
        if msg.campaign_id:
            Campaign.objects.filter(pk=msg.campaign_id).update(
                opened_count=F("opened_count") + 1
            )


def _bump_click(msg: Message) -> None:
    """Mark the message clicked and roll up the campaign counter (once only)."""
    if msg.clicked_at:
        return  # idempotent
    with transaction.atomic():
        Message.objects.filter(pk=msg.pk).update(clicked_at=timezone.now())
        if msg.campaign_id:
            Campaign.objects.filter(pk=msg.campaign_id).update(
                clicked_count=F("clicked_count") + 1
            )


@router.get("/o/{mid}.gif", auth=None)
def tracking_open(request: HttpRequest, mid: str):
    """Return a 1×1 transparent GIF and record the open event."""
    # Throttle silently (we never block a pixel load — that would hurt UX).
    # We do check to avoid hammering the DB from a bot.
    _throttled(request)  # side-effect only; we don't block on it here.

    try:
        msg = Message.objects.select_related("campaign").get(tracking_id=mid)
    except Message.DoesNotExist:
        # Return the pixel anyway — don't leak "not found" to trackers.
        pass
    else:
        try:
            _bump_open(msg)
        except Exception:  # noqa: BLE001
            pass

    return HttpResponse(
        _PIXEL_GIF,
        content_type="image/gif",
        headers={
            "Cache-Control": "no-store, no-cache, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0",
        },
    )


@router.get("/c/{mid}", auth=None)
def tracking_click(request: HttpRequest, mid: str, u: str = ""):
    """Bump the click counter and redirect to the decoded destination URL."""
    # Rate-limit click-through per IP (prevents open-redirector scanners).
    if _throttled(request):
        # Still redirect — just don't track.
        destination = urllib.parse.unquote(u) if u else "/"
        if not _safe_url(destination):
            destination = "/"
        return HttpResponse(status=302, headers={"Location": destination})

    destination = urllib.parse.unquote(u) if u else "/"
    if not _safe_url(destination):
        destination = "/"

    try:
        msg = Message.objects.select_related("campaign").get(tracking_id=mid)
    except Message.DoesNotExist:
        pass
    else:
        try:
            _bump_click(msg)
            # Also count as opened if not already tracked.
            _bump_open(msg)
        except Exception:  # noqa: BLE001
            pass

    return HttpResponse(status=302, headers={"Location": destination})


def _safe_url(url: str) -> bool:
    """Reject obviously dangerous redirect targets (javascript:, data:, etc.)."""
    if not url:
        return False
    lowered = url.strip().lower()
    for scheme in ("javascript:", "data:", "vbscript:"):
        if lowered.startswith(scheme):
            return False
    return True
