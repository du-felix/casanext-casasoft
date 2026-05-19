"""Outbound webhook event emitter.

Usage (from any create/update path):
    from apps.openapi.events import emit   # lazy import — never at module level
    emit(agency_id, "contact.created", {"id": contact.id, "email": contact.email})

The emit() function is intentionally synchronous with one retry for the demo.
# TODO Celery: replace the synchronous requests.post() with a Celery task so a
# slow/failing endpoint never blocks the main web thread.
"""

import hashlib
import hmac
import json
import logging
import time

logger = logging.getLogger(__name__)

EVENT_CHOICES = [
    "contact.created",
    "contact.updated",
    "lead.created",
    "lead.stage_changed",
    "viewing.created",
]


def emit(agency_id: int, event: str, payload: dict) -> None:
    """Fire HMAC-SHA256-signed POST to all active webhooks subscribed to *event*.

    Wraps everything in try/except so a webhook failure NEVER propagates to the
    caller — the core write must succeed regardless.
    """
    try:
        from .models import Webhook

        webhooks = Webhook.objects.filter(
            agency_id=agency_id, active=True
        )
        active = [w for w in webhooks if event in (w.events or [])]
        if not active:
            return

        body = json.dumps({"event": event, "payload": payload}).encode()

        for webhook in active:
            _deliver(webhook, body)
    except Exception:  # noqa: BLE001
        # Never let a webhook failure surface — log and swallow.
        logger.exception("emit() unhandled error for agency=%s event=%s", agency_id, event)


def _sign(secret: str, body: bytes) -> str:
    return hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()


def _deliver(webhook, body: bytes, *, retries: int = 1) -> None:
    """Attempt delivery with up to *retries* retries on transient errors.

    # TODO Celery: convert this to a Celery task with exponential back-off.
    """
    import httpx

    headers = {
        "Content-Type": "application/json",
        "X-Casanext-Event": "",  # filled below
        "X-Casanext-Signature": "",
    }
    try:
        body_dict = json.loads(body)
        headers["X-Casanext-Event"] = body_dict.get("event", "")
    except Exception:  # noqa: BLE001
        pass

    if webhook.secret:
        headers["X-Casanext-Signature"] = _sign(webhook.secret, body)

    for attempt in range(retries + 1):
        try:
            resp = httpx.post(
                webhook.url,
                content=body,
                headers=headers,
                timeout=5,
            )
            if resp.status_code < 500:
                # 2xx–4xx: delivery attempted; 4xx means misconfigured endpoint,
                # not a transient error — don't retry.
                return
        except httpx.RequestError as exc:
            logger.warning(
                "Webhook delivery failed (attempt %d/%d) url=%s err=%s",
                attempt + 1,
                retries + 1,
                webhook.url,
                exc,
            )
            if attempt < retries:
                time.sleep(0.5)
