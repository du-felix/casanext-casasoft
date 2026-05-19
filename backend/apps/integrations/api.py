"""Integrations CRUD + test endpoint.

The single source of truth for "which providers are connected for this agency."
Every gated UI surface reads from GET /integrations/.
"""

from django.conf import settings
from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema

from .adapters import get_adapter
from .adapters.base import AdapterNotImplemented
from .models import IntegrationCredential, IntegrationProvider

router = Router(tags=["integrations"])


def _platform_default_slug() -> str | None:
    """The provider slug backed by a platform-wide credential (env/settings).

    `apps.ai.services._platform_default()` resolves to Infomaniak when these
    settings are present, so every agency can use AI without saving its own
    key. The integrations list must reflect that, otherwise the UI gates AI
    as "not configured" even though every AI call genuinely works.
    """
    if getattr(settings, "INFOMANIAK_API_KEY", "") and getattr(
        settings, "INFOMANIAK_PRODUCT_ID", ""
    ):
        return "infomaniak"
    return None


class ProviderOut(Schema):
    slug: str
    name: str
    kind: str
    description: str
    docs_url: str
    requires_api_key: bool
    requires_oauth: bool
    requires_imap: bool
    config_schema: list
    adapter_status: str
    # per-agency overlay
    status: str  # not_configured | configured | error
    last_synced_at: str | None
    last_error: str


class UpsertIn(Schema):
    config: dict


class TestOut(Schema):
    ok: bool
    message: str


def _credential(agency_id: int, provider: IntegrationProvider) -> IntegrationCredential:
    cred, _ = IntegrationCredential.objects.get_or_create(
        agency_id=agency_id, provider=provider
    )
    return cred


def _serialize(provider: IntegrationProvider, cred: IntegrationCredential | None) -> dict:
    status = cred.status if cred else "not_configured"
    # An agency with no (or unconfigured) credential still has working AI via
    # the platform-default key — report it honestly as configured so the UI
    # unlocks the features that genuinely work.
    if status != "configured" and provider.slug == _platform_default_slug():
        status = "configured"
    return {
        "slug": provider.slug,
        "name": provider.name,
        "kind": provider.kind,
        "description": provider.description,
        "docs_url": provider.docs_url,
        "requires_api_key": provider.requires_api_key,
        "requires_oauth": provider.requires_oauth,
        "requires_imap": provider.requires_imap,
        "config_schema": provider.config_schema,
        "adapter_status": provider.adapter_status,
        "status": status,
        "last_synced_at": cred.last_synced_at.isoformat() if cred and cred.last_synced_at else None,
        "last_error": cred.last_error if cred else "",
    }


@router.get("/", response=list[ProviderOut])
def list_integrations(request: HttpRequest):
    agency_id = request.user.agency_id
    providers = IntegrationProvider.objects.all()
    creds = {
        c.provider_id: c
        for c in IntegrationCredential.objects.filter(agency_id=agency_id)
    } if agency_id else {}
    return [_serialize(p, creds.get(p.id)) for p in providers]


@router.get("/{slug}/", response=ProviderOut)
def get_integration(request: HttpRequest, slug: str):
    provider = get_object_or_404(IntegrationProvider, slug=slug)
    cred = (
        IntegrationCredential.objects.filter(agency_id=request.user.agency_id, provider=provider).first()
        if request.user.agency_id
        else None
    )
    return _serialize(provider, cred)


@router.put("/{slug}/", response=ProviderOut)
def upsert_integration(request: HttpRequest, slug: str, payload: UpsertIn):
    provider = get_object_or_404(IntegrationProvider, slug=slug)
    cred = _credential(request.user.agency_id, provider)
    cred.config_json = payload.config or {}
    cred.status = "configured" if cred.config_json else "not_configured"
    cred.last_error = ""
    cred.save()
    return _serialize(provider, cred)


@router.delete("/{slug}/", response=ProviderOut)
def disconnect_integration(request: HttpRequest, slug: str):
    provider = get_object_or_404(IntegrationProvider, slug=slug)
    cred = IntegrationCredential.objects.filter(
        agency_id=request.user.agency_id, provider=provider
    ).first()
    if cred:
        cred.config_json = {}
        cred.status = "not_configured"
        cred.last_error = ""
        cred.last_synced_at = None
        cred.save()
    return _serialize(provider, cred)


# ---------- Portal sync (the seam for ImmoScout24 / Homegate / Newhome) ------


class PortalActionIn(Schema):
    portal_slug: str


class PortalActionOut(Schema):
    ok: bool
    status: str
    message: str


def _portal_cred(agency_id: int, slug: str):
    return IntegrationCredential.objects.filter(
        agency_id=agency_id, provider__slug=slug, status="configured"
    ).first()


@router.post("/portals/properties/{property_id}/publish", response=PortalActionOut)
def publish_to_portal(request: HttpRequest, property_id: int, payload: PortalActionIn):
    """Create or update a PortalPublication row, then call the adapter.

    When the adapter is a stub (no partner contract), status flips to `error`
    with an honest message. When the real adapter is implemented, this same
    endpoint succeeds without any other change to the UI or model.
    """
    from apps.properties.models import PortalPublication, Property

    prop = get_object_or_404(Property, id=property_id, agency_id=request.user.agency_id)
    cred = _portal_cred(request.user.agency_id, payload.portal_slug)
    if not cred:
        return {
            "ok": False,
            "status": "error",
            "message": f"{payload.portal_slug} is not configured. Add credentials in Integrations.",
        }

    pub, _ = PortalPublication.objects.get_or_create(property=prop, portal=payload.portal_slug)

    adapter = get_adapter(payload.portal_slug)
    if adapter is None or not hasattr(adapter, "publish"):
        pub.status = "error"
        pub.error_message = "Adapter not implemented — partner contract required."
        pub.save()
        return {"ok": False, "status": pub.status, "message": pub.error_message}

    try:
        result = adapter.publish(cred.config_json, prop)
        pub.status = "published"
        pub.external_id = result.get("external_id", "")
        pub.external_url = result.get("external_url", "")
        pub.last_synced_at = timezone.now()
        pub.error_message = ""
        pub.save()
        return {"ok": True, "status": "published", "message": "Published."}
    except Exception as e:  # noqa: BLE001
        pub.status = "error"
        pub.error_message = f"{type(e).__name__}: {e}"
        pub.save()
        return {"ok": False, "status": "error", "message": pub.error_message}


@router.post("/portals/properties/{property_id}/unpublish", response=PortalActionOut)
def unpublish_from_portal(request: HttpRequest, property_id: int, payload: PortalActionIn):
    from apps.properties.models import PortalPublication

    pub = PortalPublication.objects.filter(
        property_id=property_id,
        property__agency_id=request.user.agency_id,
        portal=payload.portal_slug,
    ).first()
    if not pub:
        return {"ok": False, "status": "missing", "message": "Not published on this portal."}

    cred = _portal_cred(request.user.agency_id, payload.portal_slug)
    adapter = get_adapter(payload.portal_slug)
    if cred and adapter and hasattr(adapter, "unpublish"):
        try:
            adapter.unpublish(cred.config_json, pub)
        except Exception as e:  # noqa: BLE001
            pub.status = "error"
            pub.error_message = f"{type(e).__name__}: {e}"
            pub.save()
            return {"ok": False, "status": "error", "message": pub.error_message}

    pub.status = "unpublished"
    pub.last_synced_at = timezone.now()
    pub.error_message = ""
    pub.save()
    return {"ok": True, "status": "unpublished", "message": "Unpublished."}


@router.post("/portals/sync-all")
def sync_all_portals(request: HttpRequest):
    """Walk every PortalPublication for this agency and refresh via the adapter.

    Stub adapters keep their last status; real adapters push updates."""
    from apps.properties.models import PortalPublication

    qs = PortalPublication.objects.filter(property__agency_id=request.user.agency_id).select_related("property")
    refreshed, errored, skipped = 0, 0, 0
    for pub in qs:
        cred = _portal_cred(request.user.agency_id, pub.portal)
        adapter = get_adapter(pub.portal)
        if not cred or not adapter or not hasattr(adapter, "refresh"):
            skipped += 1
            continue
        try:
            adapter.refresh(cred.config_json, pub)
            pub.last_synced_at = timezone.now()
            pub.save()
            refreshed += 1
        except Exception as e:  # noqa: BLE001
            pub.status = "error"
            pub.error_message = f"{type(e).__name__}: {e}"
            pub.save()
            errored += 1
    return {"refreshed": refreshed, "errored": errored, "skipped": skipped}


@router.post("/{slug}/test", response=TestOut)
def test_integration(request: HttpRequest, slug: str):
    provider = get_object_or_404(IntegrationProvider, slug=slug)
    cred = _credential(request.user.agency_id, provider)
    if not cred.config_json:
        return {"ok": False, "message": "Not configured. Add credentials first."}

    adapter = get_adapter(slug)
    if adapter is None or not hasattr(adapter, "test"):
        # Honest: no adapter shipped yet.
        msg = f"{provider.name} adapter not implemented — partner contract required."
        cred.status = "error"
        cred.last_error = msg
        cred.save()
        return {"ok": False, "message": msg}

    try:
        ok, message = adapter.test(cred.config_json)
        cred.status = "configured" if ok else "error"
        cred.last_error = "" if ok else message
        cred.last_synced_at = timezone.now() if ok else cred.last_synced_at
        cred.save()
        return {"ok": ok, "message": message}
    except AdapterNotImplemented as e:
        cred.status = "error"
        cred.last_error = str(e)
        cred.save()
        return {"ok": False, "message": str(e)}
    except Exception as e:  # noqa: BLE001
        cred.status = "error"
        cred.last_error = f"{type(e).__name__}: {e}"
        cred.save()
        return {"ok": False, "message": cred.last_error}
