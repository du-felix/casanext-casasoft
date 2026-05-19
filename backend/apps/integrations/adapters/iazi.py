"""IAZI property-valuation adapter — real shape, honest-gated.

IAZI (iazi.ch) is the Swiss property valuation authority, providing automated
valuation models (AVM) for residential and commercial real estate.

This adapter is modelled on `infomaniak.py`: it validates credentials and
attempts a real API call when a key is present. Without a key it fails
honestly — it never fabricates a valuation.

Config schema: {api_key: str, client_id: str (optional)}.

IAZI REST API reference: https://www.iazi.ch/en/products/casavalue/
(production endpoint TBC with IAZI — use config["endpoint"] to override).
"""

from __future__ import annotations

import logging

logger = logging.getLogger(__name__)

_DEFAULT_ENDPOINT = "https://api.iazi.ch/v1"
_PROVIDER = "IAZI"


def _check_config(config: dict) -> tuple[bool, str]:
    if not config.get("api_key"):
        return (
            False,
            f"{_PROVIDER} not configured — add your API key in "
            "Settings → Integrations → IAZI.",
        )
    return True, ""


def _headers(config: dict) -> dict[str, str]:
    headers: dict[str, str] = {
        "Authorization": f"Bearer {config['api_key']}",
        "Accept": "application/json",
        "Content-Type": "application/json",
    }
    if config.get("client_id"):
        headers["X-Client-Id"] = config["client_id"]
    return headers


def _endpoint(config: dict) -> str:
    return (config.get("endpoint") or _DEFAULT_ENDPOINT).rstrip("/")


def test(config: dict) -> tuple[bool, str]:
    """Check whether an IAZI API key is present and the endpoint is reachable.

    Returns (True, "configured") if the key is present and the API responds.
    Returns (False, reason) if the key is missing or the API rejects the key.

    Note: this performs an authenticated probe against the IAZI API.
    The probe endpoint is TBC — update `_probe_url` once confirmed with IAZI.
    """
    ok, err = _check_config(config)
    if not ok:
        return False, err

    # Probe the IAZI API health / auth endpoint.
    # Replace /health with the correct probe path once confirmed with IAZI.
    probe_url = f"{_endpoint(config)}/health"
    try:
        import httpx

        resp = httpx.get(probe_url, headers=_headers(config), timeout=10)
        if resp.status_code == 200:
            return True, f"{_PROVIDER}: API key accepted (HTTP 200 from {probe_url})"
        return (
            False,
            f"{_PROVIDER}: API returned HTTP {resp.status_code} — "
            f"{resp.text[:200]}. Verify your key at iazi.ch.",
        )
    except Exception as exc:  # noqa: BLE001
        return False, f"{_PROVIDER}: {type(exc).__name__}: {exc}"


def valuate(config: dict, property_payload: dict) -> dict:
    """Request an automated valuation for a property.

    Requires: config["api_key"] (mandatory); config["client_id"] (optional).

    property_payload fields (Swiss market):
        - address: str  — full street address
        - zip_code: str  — Swiss postal code (4 digits)
        - municipality: str  — municipality name
        - property_type: str  — "apartment" | "house" | "commercial"
        - living_area_m2: float
        - rooms: float  — number of rooms (Swiss convention, e.g. 3.5)
        - year_built: int  — construction year
        - floor: int | None  — floor number (apartments)
        - condition: str | None  — "new" | "renovated" | "original"

    Returns:
        {
          "value_chf": int,            # estimated market value in CHF
          "value_range": [int, int],   # lower/upper confidence band
          "confidence": float,         # 0–1 confidence score
          "reference": str,            # IAZI internal reference ID
          "provider": "iazi",
        }

    Raises RuntimeError if the key is missing or the API call fails.

    IMPLEMENTATION NOTE: replace `_VALUATE_PATH` with the correct IAZI
    endpoint path once confirmed (e.g. "/valuation/residential").
    """
    ok, err = _check_config(config)
    if not ok:
        raise RuntimeError(err)

    _VALUATE_PATH = "/valuation/residential"  # TODO: confirm with IAZI
    url = f"{_endpoint(config)}{_VALUATE_PATH}"

    try:
        import httpx

        resp = httpx.post(url, headers=_headers(config), json=property_payload, timeout=30)
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(f"{_PROVIDER}: network error — {type(exc).__name__}: {exc}") from exc

    if resp.status_code == 200:
        data = resp.json()
        logger.info(
            "IAZI valuation for %s: CHF %s",
            property_payload.get("address", "?"),
            data.get("value_chf", "?"),
        )
        return {
            "value_chf": data.get("value_chf") or data.get("value"),
            "value_range": data.get("value_range", [None, None]),
            "confidence": data.get("confidence"),
            "reference": data.get("reference") or data.get("id"),
            "provider": "iazi",
        }

    raise RuntimeError(
        f"{_PROVIDER}: API returned HTTP {resp.status_code} — {resp.text[:400]}"
    )
