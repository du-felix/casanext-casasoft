"""Signed token helpers for public magic-link endpoints.

``mint(namespace, pk, ttl_seconds)`` → opaque URL-safe token string.
``resolve(namespace, token)``         → pk (int) or raises ValueError.

Tokens are HMAC-signed (Django SECRET_KEY), URL-safe base64, zero DB rows.
Format:  base64url( namespace:pk:timestamp:hmac )

TTL is enforced at resolve time. Default TTL = 7 days.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import time

from django.conf import settings

_SEP = ":"
_DEFAULT_TTL = 7 * 24 * 3600  # 7 days


def _sign(payload: str) -> str:
    key = settings.SECRET_KEY.encode()
    return hmac.new(key, payload.encode(), hashlib.sha256).hexdigest()[:24]


def mint(namespace: str, pk: int, ttl_seconds: int = _DEFAULT_TTL) -> str:
    """Return a URL-safe token string embedding *namespace*, *pk*, timestamp."""
    ts = int(time.time())
    raw = _SEP.join([namespace, str(pk), str(ts), str(ttl_seconds)])
    sig = _sign(raw)
    payload = f"{raw}{_SEP}{sig}"
    return base64.urlsafe_b64encode(payload.encode()).decode().rstrip("=")


def resolve(namespace: str, token: str) -> int:
    """Decode and verify *token* for *namespace*. Return pk.

    Raises ValueError with a reason string on any failure (bad format,
    wrong namespace, expired, bad signature). Never raises other exceptions.
    """
    # Restore padding
    padding = (4 - len(token) % 4) % 4
    try:
        payload = base64.urlsafe_b64decode(token + "=" * padding).decode()
    except Exception as exc:
        raise ValueError("invalid token encoding") from exc

    parts = payload.split(_SEP)
    if len(parts) != 5:
        raise ValueError("malformed token")

    ns, pk_str, ts_str, ttl_str, sig = parts

    if ns != namespace:
        raise ValueError("namespace mismatch")

    raw = _SEP.join([ns, pk_str, ts_str, ttl_str])
    expected = _sign(raw)
    if not hmac.compare_digest(expected, sig):
        raise ValueError("invalid signature")

    try:
        ts = int(ts_str)
        ttl = int(ttl_str)
        pk = int(pk_str)
    except ValueError as exc:
        raise ValueError("malformed token fields") from exc

    if time.time() > ts + ttl:
        raise ValueError("token expired")

    return pk
