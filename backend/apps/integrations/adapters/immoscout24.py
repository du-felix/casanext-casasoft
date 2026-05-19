"""ImmoScout24 (CH) portal adapter — SwissRETS gateway.

This adapter is **ready** (adapter_status = "ready").  It does NOT require a
B2B contract with *us*; each agency signs its own publisher agreement with
ImmoScout24 and supplies its own credentials:

    publisher_id  — the numeric publisher ID assigned by ImmoScout24
    api_key       — the secret API key / token for the import gateway
    gateway_url   — the REST import-gateway base URL
                    (default: https://rest.immoscout24.ch/v1)

The SwissRETS spec is public: https://www.swissrets.ch /
https://github.com/qualipool/swissrets
REST gateway spec: https://github.com/scout24ch/swissrets-api-definition

Anibis / Comparis / RealAdvisor / Acheter-Louer / iCasa / Immocando /
maison.work / Neubau Portal / UrbanHome do NOT have a public self-serve
listing API and stay honest 🔒 stubs — they require a commercial partner
agreement and are not implementable via the SwissRETS path.
"""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx

from apps.integrations.swissrets import build_document

logger = logging.getLogger(__name__)

_DEFAULT_GATEWAY = "https://rest.immoscout24.ch/v1"
_PORTAL_NAME = "ImmoScout24"


# ---------------------------------------------------------------------------
# Credential helpers
# ---------------------------------------------------------------------------


def _check_config(config: dict) -> tuple[bool, str]:
    """Return (ok, error_message) — empty message means config is valid."""
    missing = [f for f in ("publisher_id", "api_key") if not config.get(f)]
    if missing:
        return False, f"{_PORTAL_NAME} not configured — missing: {', '.join(missing)}. Add credentials in Settings → Integrations."
    return True, ""


def _headers(config: dict) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {config['api_key']}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }


def _gateway(config: dict) -> str:
    return (config.get("gateway_url") or _DEFAULT_GATEWAY).rstrip("/")


# ---------------------------------------------------------------------------
# Adapter contract
# ---------------------------------------------------------------------------


def test(config: dict) -> tuple[bool, str]:
    """Verify the publisher credentials against the gateway."""
    ok, err = _check_config(config)
    if not ok:
        return False, err
    url = f"{_gateway(config)}/publishers/{config['publisher_id']}"
    try:
        resp = httpx.get(url, headers=_headers(config), timeout=10)
        if resp.status_code == 200:
            return True, f"{_PORTAL_NAME}: credentials valid (publisher {config['publisher_id']})"
        return False, f"{_PORTAL_NAME}: gateway returned HTTP {resp.status_code} — {resp.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, f"{_PORTAL_NAME}: {type(exc).__name__}: {exc}"


def publish(config: dict, property_obj: Any) -> dict[str, Any]:
    """Push a SwissRETS document to the ImmoScout24 import gateway.

    Returns a dict with ``external_id`` and ``external_url`` on success.
    Raises ``RuntimeError`` with an honest message on failure so the caller
    can record it against the PortalPublication row.
    """
    ok, err = _check_config(config)
    if not ok:
        raise RuntimeError(err)

    doc = build_document(property_obj)
    pub_id = config["publisher_id"]
    url = f"{_gateway(config)}/publishers/{pub_id}/properties"

    try:
        resp = httpx.post(url, headers=_headers(config), content=json.dumps(doc), timeout=30)
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(f"{_PORTAL_NAME}: network error — {type(exc).__name__}: {exc}") from exc

    if resp.status_code in (200, 201):
        data = resp.json()
        ext_id = data.get("id", "")
        ext_url = data.get("url", f"https://www.immoscout24.ch/de/real-estate/d/{ext_id}")
        logger.info("ImmoScout24: published property %s → %s", property_obj.reference, ext_id)
        return {"external_id": str(ext_id), "external_url": ext_url}

    raise RuntimeError(
        f"{_PORTAL_NAME}: gateway returned HTTP {resp.status_code} — {resp.text[:400]}"
    )


def unpublish(config: dict, publication: Any) -> None:
    """Remove a listing from ImmoScout24."""
    ok, err = _check_config(config)
    if not ok:
        raise RuntimeError(err)

    if not publication.external_id:
        return  # nothing to remove

    pub_id = config["publisher_id"]
    url = f"{_gateway(config)}/publishers/{pub_id}/properties/{publication.external_id}"

    try:
        resp = httpx.delete(url, headers=_headers(config), timeout=15)
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(f"{_PORTAL_NAME}: {type(exc).__name__}: {exc}") from exc

    if resp.status_code not in (200, 204):
        raise RuntimeError(f"{_PORTAL_NAME}: DELETE returned HTTP {resp.status_code} — {resp.text[:200]}")

    logger.info("ImmoScout24: unpublished %s", publication.external_id)


def refresh(config: dict, publication: Any) -> None:
    """Re-push the current property state to ImmoScout24."""
    publish(config, publication.property)
