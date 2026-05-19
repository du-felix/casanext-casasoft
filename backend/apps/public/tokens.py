"""Short-lived signed tokens for public-facing magic links.

Two functions, consumed by mandate owner-links, contact self-service, and
the leadgen app::

    token = mint("owner_report", {"mandate_id": 42})
    payload = resolve("owner_report", token, max_age=3600)
    # returns None if expired, wrong kind, or tampered.

The token is a URL-safe base64-encoded HMAC-signed string.  No database
row is required; the signature is the trust anchor.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time

from django.conf import settings


def _secret() -> bytes:
    """Pull key material from SECRET_KEY (always set in Django settings)."""
    return settings.SECRET_KEY.encode()


def mint(kind: str, payload: dict) -> str:
    """Create a signed token embedding *kind* and *payload*.

    Parameters
    ----------
    kind:
        A short namespace string (e.g. ``"owner_report"``, ``"contact_profile"``).
        Resolved tokens must present the same kind — cross-kind tokens are rejected.
    payload:
        Arbitrary JSON-serialisable dict to embed.  Keep it small (IDs, not full
        objects) — the token goes into a URL.

    Returns a URL-safe ASCII string with no padding ``=`` characters.
    """
    body = json.dumps({"k": kind, "t": int(time.time()), "p": payload}, separators=(",", ":"))
    body_b64 = base64.urlsafe_b64encode(body.encode()).rstrip(b"=").decode()
    sig = hmac.new(_secret(), body_b64.encode(), hashlib.sha256).hexdigest()[:16]
    return f"{body_b64}.{sig}"


def resolve(kind: str, token: str, *, max_age: int = 86400) -> dict | None:
    """Verify and decode a token.

    Returns the original payload dict on success, or None if the token is
    invalid, expired, or belongs to a different kind.

    Parameters
    ----------
    kind:
        Expected kind — must match what was passed to ``mint``.
    token:
        The token string returned by ``mint``.
    max_age:
        Maximum age in seconds.  Default is 86 400 (24 hours).
    """
    try:
        body_b64, sig = token.rsplit(".", 1)
    except ValueError:
        return None

    # Re-compute signature.
    expected_sig = hmac.new(_secret(), body_b64.encode(), hashlib.sha256).hexdigest()[:16]
    if not hmac.compare_digest(sig, expected_sig):
        return None

    # Decode body.
    try:
        # Re-add stripped base64 padding.
        padding = 4 - len(body_b64) % 4
        body = base64.urlsafe_b64decode(body_b64 + "=" * (padding % 4))
        data = json.loads(body)
    except Exception:  # noqa: BLE001
        return None

    if data.get("k") != kind:
        return None

    issued_at = data.get("t", 0)
    if time.time() - issued_at > max_age:
        return None

    return data.get("p")
