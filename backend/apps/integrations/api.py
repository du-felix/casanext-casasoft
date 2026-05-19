"""Integrations CRUD + test endpoint.

The single source of truth for "which providers are connected for this agency."
Every gated UI surface reads from GET /integrations/.
"""

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema

from .adapters import get_adapter
from .adapters.base import AdapterNotImplemented
from .models import IntegrationCredential, IntegrationProvider

router = Router(tags=["integrations"])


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
        "status": cred.status if cred else "not_configured",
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


# ---------- Social publishing (LinkedIn / Instagram / Facebook) -------------


class SocialPostIn(Schema):
    channel: str  # linkedin | instagram | facebook
    language: str = "en"
    caption: str | None = None  # caller override; AI-drafted when omitted


class SocialPostOut(Schema):
    ok: bool
    status: str
    message: str
    channel: str
    caption: str
    image_url: str | None
    ai_used: bool
    ai_model: str


SOCIAL_KINDS = {"social"}


def _hero_photo_url(prop) -> str | None:
    """Same selection the public listing uses: explicit primary, else first photo."""
    photos = [m for m in prop.media.all() if m.kind == "photo"]
    if not photos:
        return None
    primary = next((m for m in photos if m.is_primary), None)
    return (primary or photos[0]).url


def _draft_caption(agency_id: int | None, channel: str, language: str, prop) -> tuple[str, bool, str]:
    """Returns (caption, ai_used, model). Falls back to listing facts when AI is off."""
    from apps.ai.prompts import SOCIAL_CAPTION
    from apps.ai.services import chat, resolve_client

    facts = [f"Title: {prop.title}", f"City: {prop.city}"]
    if prop.rooms:
        facts.append(f"Rooms: {prop.rooms}")
    if prop.living_surface:
        facts.append(f"Living surface: {prop.living_surface} m²")
    if prop.price and not prop.price_on_request:
        facts.append(f"Price: {prop.currency} {prop.price:,.0f}")
    elif prop.price_on_request:
        facts.append("Price: on request")
    if prop.property_type:
        facts.append(f"Type: {prop.get_property_type_display()}")
    facts_block = "\n".join(facts)

    resolved = resolve_client(agency_id)
    if resolved is None:
        # Honest non-AI fallback — never fabricate, just the title + city + CTA.
        return (
            f"{prop.title} — {prop.city}. Contact us for a viewing.",
            False,
            "",
        )
    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": SOCIAL_CAPTION},
                {
                    "role": "user",
                    "content": (
                        f"Channel: {channel}\nLanguage: {language}\n\n"
                        f"Property facts:\n{facts_block}\n\nWrite the post."
                    ),
                },
            ],
            max_tokens=300,
            temperature=0.6,
        )
        return content.strip().strip('"'), True, meta.get("model", "")
    except Exception:  # noqa: BLE001 — fall back honestly rather than 502
        return (
            f"{prop.title} — {prop.city}. Contact us for a viewing.",
            False,
            "",
        )


@router.post("/social/{property_id}/post", response=SocialPostOut)
def post_to_social(request: HttpRequest, property_id: int, payload: SocialPostIn):
    """AI-draft a caption + pick the hero photo, then hand off to the channel adapter.

    The pipeline (caption, hero-photo, credential gate) is fully real. Until the
    partner OAuth app is wired the adapter is a stub: this returns an honest
    "connect account" message instead of pretending the post went out.
    """
    from apps.properties.models import Property

    channel = payload.channel.strip().lower()
    provider = IntegrationProvider.objects.filter(slug=channel, kind__in=SOCIAL_KINDS).first()
    if provider is None:
        return {
            "ok": False, "status": "error",
            "message": f"Unknown social channel '{channel}'.",
            "channel": channel, "caption": "", "image_url": None,
            "ai_used": False, "ai_model": "",
        }

    prop = get_object_or_404(Property, id=property_id, agency_id=request.user.agency_id)

    caption = (payload.caption or "").strip()
    ai_used, ai_model = False, ""
    if not caption:
        caption, ai_used, ai_model = _draft_caption(
            request.user.agency_id, channel, payload.language, prop
        )
    image_url = _hero_photo_url(prop)

    cred = IntegrationCredential.objects.filter(
        agency_id=request.user.agency_id, provider=provider, status="configured"
    ).first()
    base = {
        "channel": channel, "caption": caption, "image_url": image_url,
        "ai_used": ai_used, "ai_model": ai_model,
    }
    if not cred:
        return {
            **base, "ok": False, "status": "not_configured",
            "message": f"Connect your {provider.name} account in Integrations to publish. "
                       f"Caption was drafted and is ready to post.",
        }

    post = {
        "caption": caption,
        "image_url": image_url,
        "property_url": "",
        "property_id": prop.id,
        "channel": channel,
    }
    adapter = get_adapter(channel)
    if adapter is None or not hasattr(adapter, "publish"):
        return {
            **base, "ok": False, "status": "error",
            "message": f"{provider.name} adapter not implemented — partner OAuth required.",
        }
    try:
        result = adapter.publish(cred.config_json, post)
        cred.last_synced_at = timezone.now()
        cred.last_error = ""
        cred.save()
        return {
            **base, "ok": True, "status": "published",
            "message": f"Posted to {provider.name}.",
            "image_url": result.get("external_url") or image_url,
        }
    except NotImplementedError as e:
        return {
            **base, "ok": False, "status": "not_configured",
            "message": str(e),
        }
    except Exception as e:  # noqa: BLE001
        cred.last_error = f"{type(e).__name__}: {e}"
        cred.save()
        return {**base, "ok": False, "status": "error", "message": cred.last_error}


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
