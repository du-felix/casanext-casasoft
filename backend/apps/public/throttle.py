"""Simple per-IP rate-limit helper shared by all public unauthenticated endpoints.

Import and call ``throttled(request)`` — returns True when the IP is over
the limit; fails OPEN (returns False) if the cache backend is unavailable so
a bad cache config never accidentally DDoS-guards a real user.
"""

from __future__ import annotations

from django.core.cache import cache
from django.http import HttpRequest

_WINDOW = 300   # seconds
_MAX = 30       # requests per window per IP


def _client_ip(request: HttpRequest) -> str:
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def throttled(request: HttpRequest, *, prefix: str = "pub", max_requests: int = _MAX, window: int = _WINDOW) -> bool:
    """Return True when *request* exceeds the per-IP limit for *prefix*.

    Deliberately fails OPEN on cache errors — never block a real user because
    the cache backend is unavailable.
    """
    key = f"{prefix}:throttle:{_client_ip(request)}"
    try:
        added = cache.add(key, 1, timeout=window)
        if added:
            return False
        try:
            count = cache.incr(key)
        except ValueError:
            cache.set(key, 1, timeout=window)
            return False
        return count > max_requests
    except Exception:  # noqa: BLE001
        return False
