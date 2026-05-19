"""API-key authentication for the v1 public API surface.

KeyAuth validates ``Authorization: Bearer <key>`` OR ``X-Api-Key: <key>``
headers. On success it returns the ApiKey instance (available as
``request.auth`` in endpoint handlers). Session cookies are rejected — this
surface is strictly key-only.

Isolation guarantee: the main ``NinjaAPI`` instance (``casanext/api.py``) uses
``ninja.security.django_auth`` (session + CSRF) for ALL its routers. The v1
NinjaAPI instance (``apps/openapi/api.py``) uses ONLY ``KeyAuth`` — it never
calls ``django.contrib.auth`` session machinery. The two instances are mounted
at different URL prefixes (``/api/`` vs ``/api/v1/``) and share no auth code.
"""

from django.utils import timezone
from ninja.security import HttpBearer


class KeyAuth(HttpBearer):
    """Ninja security class that validates API keys stored as SHA-256 hashes."""

    def authenticate(self, request, token: str):
        """Return the ApiKey row if *token* is valid and not revoked, else None."""
        # Also accept X-Api-Key header (some clients prefer this)
        if not token:
            token = request.headers.get("X-Api-Key", "")
        if not token:
            return None

        from .models import ApiKey

        key_hash = ApiKey.hash_key(token)
        try:
            key = ApiKey.objects.select_related("agency").get(
                key_hash=key_hash, revoked_at__isnull=True
            )
        except ApiKey.DoesNotExist:
            return None

        # Bump last_used_at asynchronously-ish: use update() to avoid
        # loading the full object again.
        ApiKey.objects.filter(pk=key.pk).update(last_used_at=timezone.now())
        return key
