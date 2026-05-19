"""API-key authentication for the public /api/v1 surface.

Deliberately NOT `django_auth`: the v1 API is consumed by machines
(HubSpot/Zapier/Make), not the SPA. A request authenticates with a bearer
token in either header form:

    Authorization: Bearer csk_xxx
    X-API-Key: csk_xxx

On success `request.auth` is the `ApiKey` instance and
`request.api_agency_id` is the agency the key belongs to — every v1
endpoint scopes its queryset by that id, so a key can never read another
agency's data. `last_used` is bumped (throttled to once/minute to avoid a
write per request).
"""

from __future__ import annotations

from django.utils import timezone
from ninja.security import APIKeyHeader, HttpBearer

from .models import ApiKey, hash_key


def _resolve(raw: str) -> ApiKey | None:
    if not raw:
        return None
    raw = raw.strip()
    try:
        key = ApiKey.objects.select_related("agency").get(
            key_hash=hash_key(raw), revoked=False
        )
    except ApiKey.DoesNotExist:
        return None
    now = timezone.now()
    # Throttle the write: only touch the row once per minute.
    if not key.last_used or (now - key.last_used).total_seconds() > 60:
        ApiKey.objects.filter(pk=key.pk).update(last_used=now)
    return key


class KeyAuth(HttpBearer):
    """`Authorization: Bearer csk_…`."""

    openapi_name = "Bearer API key"

    def authenticate(self, request, token):
        key = _resolve(token)
        if key is None:
            return None
        request.api_agency_id = key.agency_id
        return key


class KeyAuthHeader(APIKeyHeader):
    """`X-API-Key: csk_…` — convenience for clients that can't set Bearer."""

    param_name = "X-API-Key"
    openapi_name = "X-API-Key"

    def authenticate(self, request, key):
        api_key = _resolve(key)
        if api_key is None:
            return None
        request.api_agency_id = api_key.agency_id
        return api_key


# Both schemes accepted on every v1 endpoint. Ninja documents both in the
# generated OpenAPI schema so connectors can pick whichever they support.
key_auth = [KeyAuth(), KeyAuthHeader()]


def require_scope(request, scope: str) -> None:
    """Raise if the authenticating key lacks `scope`. Call at the top of
    write endpoints (and reads that expose PII)."""
    from ninja.errors import HttpError

    key: ApiKey | None = getattr(request, "auth", None)
    if key is None or not key.has_scope(scope):
        raise HttpError(403, f"API key is missing required scope: {scope}")
