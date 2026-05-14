"""AI provider resolution + unified chat dispatch.

Provider is chosen per-request:
1. The agency's explicit `ai_provider_slug` (set in Settings → AI) if that
   provider's credential is configured.
2. Otherwise, the first AI-kind credential the agency has configured.
3. Otherwise, the platform-default Infomaniak credentials from env.
4. Otherwise None → endpoints return 503.

Each adapter exposes `chat(config, messages, **kwargs) -> (content, meta)`.
services.chat() is just routing.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

from django.conf import settings

from apps.agencies.models import Agency
from apps.integrations.adapters import get_adapter
from apps.integrations.models import IntegrationCredential


@dataclass
class Resolved:
    slug: str  # "infomaniak" | "anthropic" | "openai"
    config: dict
    source: str  # "agency" | "platform"

    @property
    def model(self) -> str:
        return self.config.get("model") or _default_model(self.slug)


def _default_model(slug: str) -> str:
    return {
        "infomaniak": "mixtral",
        "anthropic": "claude-haiku-4-5-20251001",
        "openai": "gpt-4o-mini",
    }.get(slug, "")


def _platform_default() -> Resolved | None:
    if settings.INFOMANIAK_API_KEY and settings.INFOMANIAK_PRODUCT_ID:
        return Resolved(
            slug="infomaniak",
            config={
                "api_key": settings.INFOMANIAK_API_KEY,
                "product_id": settings.INFOMANIAK_PRODUCT_ID,
                "model": settings.INFOMANIAK_MODEL or "mixtral",
            },
            source="platform",
        )
    return None


def resolve_client(agency_id: int | None) -> Resolved | None:
    if not agency_id:
        return _platform_default()

    agency = Agency.objects.filter(id=agency_id).first()
    # 1. Explicit preference
    if agency and agency.ai_provider_slug:
        cred = IntegrationCredential.objects.filter(
            agency_id=agency_id,
            provider__slug=agency.ai_provider_slug,
            provider__kind="ai",
            status="configured",
        ).first()
        if cred and cred.config_json:
            return Resolved(slug=cred.provider.slug, config=cred.config_json, source="agency")

    # 2. First configured AI credential
    cred = (
        IntegrationCredential.objects.filter(
            agency_id=agency_id, provider__kind="ai", status="configured"
        )
        .select_related("provider")
        .first()
    )
    if cred and cred.config_json:
        return Resolved(slug=cred.provider.slug, config=cred.config_json, source="agency")

    # 3. Platform default
    return _platform_default()


def chat(
    resolved: Resolved,
    messages: Iterable[dict],
    *,
    max_tokens: int = 512,
    temperature: float = 0.4,
    response_format: dict | None = None,
) -> tuple[str, dict]:
    """Run a chat completion via the resolved provider's adapter."""
    adapter = get_adapter(resolved.slug)
    if adapter is None or not hasattr(adapter, "chat"):
        raise RuntimeError(f"No chat() in adapter for provider {resolved.slug!r}")
    content, meta = adapter.chat(
        resolved.config,
        list(messages),
        max_tokens=max_tokens,
        temperature=temperature,
        response_format=response_format,
    )
    meta.setdefault("source", resolved.source)
    return content, meta
