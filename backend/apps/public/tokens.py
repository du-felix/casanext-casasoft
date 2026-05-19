"""Signed, expiring magic-link tokens for the public surface.

Shared by owner-report links (A4), contact self-service / DSG pages (E4) and
any other "view this without logging in" flow. Uses Django's signing so no
token table is required for the simple cases; callers that need revocation
keep their own token row and still sign the opaque id with these helpers.
"""

from __future__ import annotations

from django.core import signing

_MAX_AGE_DEFAULT = 60 * 60 * 24 * 30  # 30 days


def mint(kind: str, payload: dict) -> str:
    """Return an opaque URL-safe token carrying `payload`, namespaced by `kind`."""
    return signing.dumps(payload, salt=f"casanext.public.{kind}")


def resolve(kind: str, token: str, *, max_age: int = _MAX_AGE_DEFAULT) -> dict | None:
    """Return the payload or None if the token is invalid/expired/tampered."""
    try:
        return signing.loads(token, salt=f"casanext.public.{kind}", max_age=max_age)
    except signing.BadSignature:
        return None
