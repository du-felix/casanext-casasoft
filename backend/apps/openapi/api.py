"""Management router for the Open API — session-authenticated.

This is the *control plane* the SPA's Settings → Developer tab uses to:
- mint / list / revoke `ApiKey`s (plaintext shown exactly once)
- create / list / delete `Webhook`s + see delivery health
- inspect available scopes / events / the OpenAPI doc URL
- configure `ConnectorMapping` rows for the HubSpot/Salesforce/Dynamics/
  Zapier adapters and run their (stub) sync.

It is mounted on the existing session API (`auth=django_auth`), NOT on the
v1 instance — managing keys with a key would be a bootstrap problem.
"""

from __future__ import annotations

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema

from apps.integrations.adapters import get_adapter
from apps.integrations.models import IntegrationCredential

from .models import (
    SCOPES,
    WEBHOOK_EVENTS,
    ApiKey,
    ConnectorMapping,
    Webhook,
    generate_key,
)

router = Router(tags=["developer"])

CONNECTOR_SLUGS = ["hubspot", "salesforce", "dynamics", "zapier"]


# ---------------------------------------------------------------------------
# Discovery
# ---------------------------------------------------------------------------


class CapabilitiesOut(Schema):
    scopes: list[str]
    events: list[str]
    openapi_url: str
    docs_url: str
    connectors: list[str]


@router.get("/capabilities", response=CapabilitiesOut)
def capabilities(request: HttpRequest):
    return {
        "scopes": SCOPES,
        "events": WEBHOOK_EVENTS,
        "openapi_url": "/api/v1/openapi.json",
        "docs_url": "/api/v1/docs",
        "connectors": CONNECTOR_SLUGS,
    }


# ---------------------------------------------------------------------------
# API keys
# ---------------------------------------------------------------------------


class ApiKeyOut(Schema):
    id: int
    name: str
    key_suffix: str
    scopes: list[str]
    revoked: bool
    last_used: str | None
    created_at: str


class ApiKeyCreatedOut(ApiKeyOut):
    # plaintext — returned EXACTLY once, on creation, never again.
    plaintext: str


class ApiKeyIn(Schema):
    name: str
    scopes: list[str] = []


def _key_out(k: ApiKey) -> dict:
    return {
        "id": k.id,
        "name": k.name,
        "key_suffix": k.key_suffix,
        "scopes": k.scopes or [],
        "revoked": k.revoked,
        "last_used": k.last_used.isoformat() if k.last_used else None,
        "created_at": k.created_at.isoformat(),
    }


@router.get("/keys", response=list[ApiKeyOut])
def list_keys(request: HttpRequest):
    qs = ApiKey.objects.filter(agency_id=request.user.agency_id)
    return [_key_out(k) for k in qs]


@router.post("/keys", response={201: ApiKeyCreatedOut})
def create_key(request: HttpRequest, payload: ApiKeyIn):
    valid = [s for s in payload.scopes if s in SCOPES]
    plaintext, key_hash = generate_key()
    k = ApiKey.objects.create(
        agency_id=request.user.agency_id,
        name=payload.name or "API key",
        key_hash=key_hash,
        key_suffix=plaintext[-4:],
        scopes=valid,
        created_by=request.user,
    )
    out = _key_out(k)
    out["plaintext"] = plaintext  # shown once; never stored in plaintext
    return 201, out


@router.post("/keys/{key_id}/revoke", response=ApiKeyOut)
def revoke_key(request: HttpRequest, key_id: int):
    k = get_object_or_404(ApiKey, pk=key_id, agency_id=request.user.agency_id)
    k.revoked = True
    k.save(update_fields=["revoked"])
    return _key_out(k)


@router.delete("/keys/{key_id}")
def delete_key(request: HttpRequest, key_id: int):
    k = get_object_or_404(ApiKey, pk=key_id, agency_id=request.user.agency_id)
    k.delete()
    return {"detail": "deleted"}


# ---------------------------------------------------------------------------
# Webhooks
# ---------------------------------------------------------------------------


class WebhookOut(Schema):
    id: int
    url: str
    events: list[str]
    active: bool
    created_at: str
    last_delivery_at: str | None
    last_status: str
    failure_count: int


class WebhookCreatedOut(WebhookOut):
    # signing secret — returned once at creation so the receiver can verify.
    secret: str


class WebhookIn(Schema):
    url: str
    events: list[str] = []
    active: bool = True


def _hook_out(h: Webhook) -> dict:
    return {
        "id": h.id,
        "url": h.url,
        "events": h.events or [],
        "active": h.active,
        "created_at": h.created_at.isoformat(),
        "last_delivery_at": h.last_delivery_at.isoformat()
        if h.last_delivery_at
        else None,
        "last_status": h.last_status,
        "failure_count": h.failure_count,
    }


@router.get("/webhooks", response=list[WebhookOut])
def list_webhooks(request: HttpRequest):
    qs = Webhook.objects.filter(agency_id=request.user.agency_id)
    return [_hook_out(h) for h in qs]


@router.post("/webhooks", response={201: WebhookCreatedOut})
def create_webhook(request: HttpRequest, payload: WebhookIn):
    valid = [e for e in payload.events if e in WEBHOOK_EVENTS] or ["*"]
    h = Webhook.objects.create(
        agency_id=request.user.agency_id,
        url=payload.url,
        events=valid,
        active=payload.active,
        secret=Webhook.generate_secret(),
    )
    out = _hook_out(h)
    out["secret"] = h.secret  # shown once
    return 201, out


@router.patch("/webhooks/{hook_id}", response=WebhookOut)
def update_webhook(request: HttpRequest, hook_id: int, payload: WebhookIn):
    h = get_object_or_404(Webhook, pk=hook_id, agency_id=request.user.agency_id)
    h.url = payload.url
    h.events = [e for e in payload.events if e in WEBHOOK_EVENTS] or ["*"]
    h.active = payload.active
    h.save(update_fields=["url", "events", "active"])
    return _hook_out(h)


@router.delete("/webhooks/{hook_id}")
def delete_webhook(request: HttpRequest, hook_id: int):
    h = get_object_or_404(Webhook, pk=hook_id, agency_id=request.user.agency_id)
    h.delete()
    return {"detail": "deleted"}


class WebhookTestOut(Schema):
    ok: bool
    delivered: int
    message: str


@router.post("/webhooks/{hook_id}/test", response=WebhookTestOut)
def test_webhook(request: HttpRequest, hook_id: int):
    """Fire a signed `ping` event at one webhook so the integrator can verify
    their signature check before going live."""
    from .events import emit

    h = get_object_or_404(Webhook, pk=hook_id, agency_id=request.user.agency_id)
    # temporarily subscribe-all semantics: emit() filters by subscription, so
    # use the first subscribed event (or contact.created) as the ping vehicle.
    delivered = emit(
        request.user.agency_id,
        "ping",
        {"hook_id": h.id, "sent_at": timezone.now().isoformat()},
    )
    if h.subscribes_to("ping"):
        return {
            "ok": delivered > 0,
            "delivered": delivered,
            "message": "Ping delivered." if delivered else "Endpoint did not 2xx.",
        }
    return {
        "ok": False,
        "delivered": 0,
        "message": (
            "This webhook isn't subscribed to 'ping'. Subscribe to '*' to "
            "receive test pings, or trigger a real event."
        ),
    }


# ---------------------------------------------------------------------------
# Connectors (HubSpot / Salesforce / Dynamics / Zapier)
# ---------------------------------------------------------------------------


class ConnectorOut(Schema):
    slug: str
    name: str
    credential_status: str  # not_configured | configured | error
    mappings: list


class ConnectorMappingIn(Schema):
    connector_slug: str
    resource: str
    direction: str = "bidirectional"
    field_map: dict = {}
    enabled: bool = True


def _mapping_out(m: ConnectorMapping) -> dict:
    return {
        "id": m.id,
        "connector_slug": m.connector_slug,
        "resource": m.resource,
        "direction": m.direction,
        "field_map": m.field_map or {},
        "enabled": m.enabled,
        "last_synced_at": m.last_synced_at.isoformat()
        if m.last_synced_at
        else None,
        "last_error": m.last_error,
    }


@router.get("/connectors", response=list[ConnectorOut])
def list_connectors(request: HttpRequest):
    agency_id = request.user.agency_id
    creds = {
        c.provider.slug: c.status
        for c in IntegrationCredential.objects.filter(
            agency_id=agency_id, provider__slug__in=CONNECTOR_SLUGS
        ).select_related("provider")
    }
    maps: dict[str, list] = {}
    for m in ConnectorMapping.objects.filter(agency_id=agency_id):
        maps.setdefault(m.connector_slug, []).append(_mapping_out(m))
    return [
        {
            "slug": slug,
            "name": slug.capitalize(),
            "credential_status": creds.get(slug, "not_configured"),
            "mappings": maps.get(slug, []),
        }
        for slug in CONNECTOR_SLUGS
    ]


@router.put("/connectors/mappings", response=dict)
def upsert_mapping(request: HttpRequest, payload: ConnectorMappingIn):
    m, _ = ConnectorMapping.objects.update_or_create(
        agency_id=request.user.agency_id,
        connector_slug=payload.connector_slug,
        resource=payload.resource,
        defaults={
            "direction": payload.direction,
            "field_map": payload.field_map,
            "enabled": payload.enabled,
        },
    )
    return _mapping_out(m)


class SyncOut(Schema):
    ok: bool
    message: str


@router.post("/connectors/{slug}/sync", response=SyncOut)
def sync_connector(request: HttpRequest, slug: str):
    """Run the connector's adapter sync. Honest stub today: every connector
    returns "Adapter not implemented — partner contract required" until the
    OAuth app + adapter body land. The credential UI, mapping model and this
    scheduler entry point are real."""
    if slug not in CONNECTOR_SLUGS:
        return {"ok": False, "message": f"Unknown connector: {slug}"}

    cred = IntegrationCredential.objects.filter(
        agency_id=request.user.agency_id,
        provider__slug=slug,
        status="configured",
    ).first()
    if not cred:
        return {
            "ok": False,
            "message": f"{slug} is not configured. Add credentials in Integrations.",
        }

    adapter = get_adapter(slug)
    if adapter is None or not hasattr(adapter, "sync"):
        return {
            "ok": False,
            "message": f"{slug} adapter not implemented — partner contract required.",
        }
    try:
        result = adapter.sync(cred.config_json, since=None)
        ConnectorMapping.objects.filter(
            agency_id=request.user.agency_id, connector_slug=slug
        ).update(last_synced_at=timezone.now(), last_error="")
        return {"ok": True, "message": str(result)}
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "message": f"{type(e).__name__}: {e}"}
