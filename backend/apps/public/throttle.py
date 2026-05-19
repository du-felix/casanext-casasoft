"""Cache-based per-IP rate limiting for the unauthenticated public surface.

The public router has no session auth, so it must defend itself. This is a
simple fixed-window counter in Django's default cache (LocMemCache in dev).
For production this would move to Redis — documented seam, not infra in this
pass.
"""

from __future__ import annotations

from django.core.cache import cache
from ninja.errors import HttpError


def client_ip(request) -> str:
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "0.0.0.0")


def throttle(request, bucket: str, *, limit: int = 60, window: int = 60) -> None:
    """Allow `limit` requests per `window` seconds per (bucket, IP).

    Raises HttpError(429) when the limit is exceeded.
    """
    key = f"pub:throttle:{bucket}:{client_ip(request)}"
    try:
        count = cache.get(key, 0)
        if count >= limit:
            raise HttpError(429, "Rate limit exceeded — slow down.")
        # add() sets only if absent (starts the window); incr() bumps it.
        if cache.add(key, 1, timeout=window) is False:
            cache.incr(key)
    except HttpError:
        raise
    except Exception:
        # A cache backend hiccup must never take the public site down.
        pass
