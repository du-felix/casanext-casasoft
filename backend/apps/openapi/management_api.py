"""Session-authenticated management endpoints for the Developer settings UI.

These are added to the MAIN session-authenticated NinjaAPI (casanext/api.py)
under /developer/... so the Settings → Developer tab can use the normal
session cookie + CSRF pattern used by all other Settings tabs.

API key secrets: the full raw key is returned ONLY on creation (status 201).
Subsequent GET requests return only the prefix — the secret cannot be recovered.
"""

from __future__ import annotations

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema

from .models import ApiKey, Webhook

router = Router(tags=["developer"])

ALLOWED_SCOPES = [
    "contacts:read", "contacts:write",
    "properties:read", "properties:write",
    "leads:read", "leads:write",
]


# ---------------------------------------------------------------------------
# API key management
# ---------------------------------------------------------------------------


class ApiKeyOut(Schema):
    id: int
    name: str
    prefix: str
    scopes: list
    last_used_at: str | None
    created_at: str
    revoked: bool


class ApiKeyCreateIn(Schema):
    name: str
    scopes: list


class ApiKeyCreatedOut(Schema):
    """Returned ONCE at creation. Contains the full key — store it now."""
    id: int
    name: str
    prefix: str
    scopes: list
    key: str  # full raw key — shown once, never stored
    created_at: str


def _agency(request: HttpRequest):
    if not request.user.is_superuser and request.user.agency_id:
        from apps.agencies.models import Agency
        return Agency.objects.get(pk=request.user.agency_id)
    elif request.user.is_superuser:
        # Superuser: return the first agency (demo convenience)
        from apps.agencies.models import Agency
        return Agency.objects.first()
    return None


@router.get("/keys", response=list[ApiKeyOut], summary="List API keys")
def list_keys(request: HttpRequest):
    agency = _agency(request)
    if not agency:
        return []
    qs = ApiKey.objects.filter(agency=agency, revoked_at__isnull=True)
    return [
        ApiKeyOut(
            id=k.id,
            name=k.name,
            prefix=k.prefix,
            scopes=k.scopes or [],
            last_used_at=k.last_used_at.isoformat() if k.last_used_at else None,
            created_at=k.created_at.isoformat(),
            revoked=k.revoked_at is not None,
        )
        for k in qs
    ]


@router.post("/keys", response={201: ApiKeyCreatedOut}, summary="Generate a new API key")
def create_key(request: HttpRequest, payload: ApiKeyCreateIn):
    agency = _agency(request)
    if not agency:
        return 403, {"detail": "No agency associated with this account."}

    # Validate scopes
    invalid = [s for s in payload.scopes if s not in ALLOWED_SCOPES]
    if invalid:
        return 400, {"detail": f"Unknown scopes: {invalid}"}

    raw_key, prefix, key_hash = ApiKey.generate()
    key = ApiKey.objects.create(
        agency=agency,
        name=payload.name,
        prefix=prefix,
        key_hash=key_hash,
        scopes=payload.scopes,
    )
    return 201, ApiKeyCreatedOut(
        id=key.id,
        name=key.name,
        prefix=prefix,
        scopes=payload.scopes,
        key=raw_key,
        created_at=key.created_at.isoformat(),
    )


@router.delete("/keys/{key_id}", summary="Revoke an API key")
def revoke_key(request: HttpRequest, key_id: int):
    agency = _agency(request)
    key = get_object_or_404(ApiKey, id=key_id, agency=agency, revoked_at__isnull=True)
    key.revoked_at = timezone.now()
    key.save(update_fields=["revoked_at"])
    return {"detail": "Key revoked"}


# ---------------------------------------------------------------------------
# Webhook management
# ---------------------------------------------------------------------------


class WebhookOut(Schema):
    id: int
    url: str
    events: list
    active: bool
    created_at: str


class WebhookIn(Schema):
    url: str
    events: list


@router.get("/webhooks", response=list[WebhookOut], summary="List webhooks")
def list_webhooks(request: HttpRequest):
    agency = _agency(request)
    if not agency:
        return []
    return [
        WebhookOut(
            id=w.id,
            url=w.url,
            events=w.events or [],
            active=w.active,
            created_at=w.created_at.isoformat(),
        )
        for w in Webhook.objects.filter(agency=agency)
    ]


@router.post("/webhooks", response={201: WebhookOut}, summary="Create webhook")
def create_webhook(request: HttpRequest, payload: WebhookIn):
    agency = _agency(request)
    if not agency:
        return 403, {"detail": "No agency associated with this account."}
    w = Webhook.objects.create(
        agency=agency,
        url=payload.url,
        events=payload.events,
        secret=Webhook.generate_secret(),
        active=True,
    )
    return 201, WebhookOut(
        id=w.id,
        url=w.url,
        events=w.events or [],
        active=w.active,
        created_at=w.created_at.isoformat(),
    )


@router.delete("/webhooks/{webhook_id}", summary="Delete webhook")
def delete_webhook(request: HttpRequest, webhook_id: int):
    agency = _agency(request)
    wh = get_object_or_404(Webhook, id=webhook_id, agency=agency)
    wh.delete()
    return {"detail": "Deleted"}
