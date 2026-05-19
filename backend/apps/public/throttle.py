"""Simple per-IP rate throttle backed by Django's cache framework.

Usage::

    from apps.public.throttle import throttle
    if throttle(request, "landing_submit", limit=20, window=300):
        raise HttpError(429, "Too many requests.")

The function is intentionally simple: it fails OPEN (allows the request)
if the cache backend is unavailable, so a Redis outage never turns into a
public-facing 429 flood.
"""

from __future__ import annotations

from django.core.cache import cache
from django.http import HttpRequest


def _client_ip(request: HttpRequest) -> str:
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def throttle(
    request: HttpRequest,
    bucket: str,
    *,
    limit: int = 30,
    window: int = 300,
) -> bool:
    """Return True if this IP is OVER the rate limit for ``bucket``.

    Parameters
    ----------
    request:
        The current Django request (used to extract the client IP).
    bucket:
        A string key that namespaces independent rate-limit counters.
        Use a short slug like ``"landing_submit"`` or ``"magnet_dl"``.
    limit:
        Maximum number of requests allowed within ``window`` seconds.
        Default is 30.
    window:
        Time window in seconds.  Default is 300 (5 minutes).

    Returns True when the caller should respond with 429; False when the
    request is within the limit.  Fails OPEN (returns False) on cache error.
    """
    key = f"throttle:{bucket}:{_client_ip(request)}"
    try:
        added = cache.add(key, 1, timeout=window)
        if added:
            return False
        try:
            count = cache.incr(key)
        except ValueError:
            # Key expired between add() and incr() — fresh window.
            cache.set(key, 1, timeout=window)
            return False
        return count > limit
    except Exception:  # noqa: BLE001 — degrade to allow on broken cache.
        return False
