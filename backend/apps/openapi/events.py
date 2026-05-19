"""Outbound webhook dispatch.

`emit(agency_id, event, payload)` fans an event out to every active
`Webhook` for the agency that subscribes to it. Each delivery is an
HMAC-SHA256-signed POST so the receiver can verify authenticity.

Delivery is **synchronous with a small bounded retry** — correct for the
demo and small volumes. The Celery seam is marked below: in production this
whole function body becomes `deliver_webhook.delay(webhook_id, event, body)`.

This module is imported from the contact/lead/viewing API write paths. It
must never raise into those paths — a broken webhook endpoint cannot break
a CRUD request — so every failure is swallowed and recorded on the Webhook
row instead.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import time
from typing import Any

from django.utils import timezone

logger = logging.getLogger("apps.openapi.webhooks")

# --- tuning -----------------------------------------------------------------
_TIMEOUT_SECONDS = 5
_MAX_ATTEMPTS = 3
_BACKOFF_SECONDS = 0.5  # 0.5s, 1.0s between the 3 attempts


def sign(secret: str, body: bytes) -> str:
    return hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()


def _post_with_retry(url: str, body: bytes, headers: dict) -> tuple[bool, str]:
    """Best-effort delivery. Returns (ok, status_message).

    TODO(celery): replace the in-process retry loop with a queued task so a
    slow receiver doesn't block the originating CRUD request. The signature +
    payload contract here stays identical when that lands.
    """
    try:
        import requests  # lazy import; not all deploys need it loaded
    except ImportError:  # pragma: no cover - requests is a transitive dep
        logger.warning("requests not installed; webhook %s skipped", url)
        return False, "requests-not-installed"

    last = "no-attempt"
    for attempt in range(1, _MAX_ATTEMPTS + 1):
        try:
            resp = requests.post(
                url, data=body, headers=headers, timeout=_TIMEOUT_SECONDS
            )
            if 200 <= resp.status_code < 300:
                return True, f"HTTP {resp.status_code}"
            last = f"HTTP {resp.status_code}"
        except Exception as e:  # noqa: BLE001 - never propagate to the CRUD path
            last = f"{type(e).__name__}: {e}"
        if attempt < _MAX_ATTEMPTS:
            time.sleep(_BACKOFF_SECONDS * attempt)
    return False, last


def emit(agency_id: int, event: str, payload: dict[str, Any]) -> int:
    """Dispatch `event` to every subscribed, active webhook for the agency.

    Returns the number of endpoints delivered to successfully. Safe to call
    from any write path — it never raises.
    """
    # Local import: keeps this module importable from app api.py files
    # without triggering an app-registry cycle at import time.
    from .models import Webhook

    try:
        hooks = list(
            Webhook.objects.filter(agency_id=agency_id, active=True)
        )
    except Exception:  # noqa: BLE001 - DB hiccup must not break CRUD
        logger.exception("webhook lookup failed for agency %s", agency_id)
        return 0

    if not hooks:
        return 0

    envelope = {
        "event": event,
        "created_at": timezone.now().isoformat(),
        "agency_id": agency_id,
        "data": payload,
    }
    body = json.dumps(envelope, default=str).encode("utf-8")
    delivered = 0

    for hook in hooks:
        if not hook.subscribes_to(event):
            continue
        headers = {
            "Content-Type": "application/json",
            "User-Agent": "Casanext-Webhooks/1",
            "X-Casanext-Event": event,
            "X-Casanext-Signature": "sha256=" + sign(hook.secret, body),
        }
        ok, status = _post_with_retry(hook.url, body, headers)
        try:
            hook.last_delivery_at = timezone.now()
            hook.last_status = status[:200]
            if ok:
                hook.failure_count = 0
                delivered += 1
            else:
                hook.failure_count = (hook.failure_count or 0) + 1
            hook.save(
                update_fields=["last_delivery_at", "last_status", "failure_count"]
            )
        except Exception:  # noqa: BLE001
            logger.exception("could not record webhook delivery state")

    return delivered
