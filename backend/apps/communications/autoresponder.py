"""A3 · Auto-responder engine.

`process(email_message)` is the single entry point. It is called:
- synchronously from `POST /communications/inbox/{id}/auto-draft` (demo trigger),
- and (later) from the IMAP adapter's ingest path (B4) once that lands.

Behaviour, per the gap-plan spec:
1. Find the agency's `AutoResponderRule` for the message's classified `intent`.
   No rule, or rule disabled → no-op (returns None).
2. Build a grounded prompt from the linked property + contact and ask
   `apps/ai/services.chat` with the existing `SMART_REPLY` system prompt.
   If AI isn't configured for the agency we honestly no-op (the inbox keeps
   showing the message un-drafted) rather than fabricating a reply.
3. Persist a `Message(status=draft)` reply + flip `EmailMessage.auto_drafted`.
4. If `rule.auto_send` AND an email adapter is configured for the agency,
   the draft is "enqueued" to send. No email adapter exists yet, so this
   path stays honest: status remains `draft` and the broker reviews it.

Returns the created `Message`, or None when nothing was drafted.
"""

from __future__ import annotations

from django.utils import timezone

from apps.integrations.adapters import get_adapter
from apps.integrations.models import IntegrationCredential

from .models import AutoResponderRule, EmailMessage, Message

# Email providers that, when configured, mean we *could* really send.
_EMAIL_PROVIDER_SLUGS = ("imap", "gmail", "m365")


def email_adapter_ready(agency_id: int | None) -> bool:
    """True only when the agency has a configured email credential AND a real
    adapter is implemented for it. Today no email adapter ships, so this is
    effectively always False — which keeps auto-send honest (stays draft)."""
    if not agency_id:
        return False
    creds = IntegrationCredential.objects.filter(
        agency_id=agency_id,
        provider__slug__in=_EMAIL_PROVIDER_SLUGS,
        provider__kind="email",
        status="configured",
    ).select_related("provider")
    for cred in creds:
        adapter = get_adapter(cred.provider.slug)
        if adapter is not None and hasattr(adapter, "send_email"):
            return True
    return False


def _context_block(em: EmailMessage) -> str:
    lines: list[str] = []
    if em.related_property_id and em.related_property:
        p = em.related_property
        bits = [f"Listing: {p.title}", f"Reference: {p.reference}", f"City: {p.city}"]
        if p.price is not None:
            bits.append(f"Price: {p.currency} {p.price:,.0f}")
        if p.rooms is not None:
            bits.append(f"Rooms: {p.rooms}")
        lines.append(" · ".join(bits))
    if em.contact_id and em.contact:
        c = em.contact
        lines.append(f"Known contact: {c.display_name}" + (f" ({c.email})" if c.email else ""))
    return "\n".join(lines)


def process(email_message: EmailMessage) -> Message | None:
    """Generate (and optionally enqueue) an auto-reply for one inbound email."""
    em = email_message
    rule = AutoResponderRule.objects.filter(
        agency_id=em.agency_id, intent=em.intent, enabled=True
    ).first()
    if rule is None:
        return None

    # Lazy import keeps this module importable even if apps.ai is mid-refactor.
    try:
        from apps.ai.services import chat, resolve_client
    except Exception:  # noqa: BLE001
        return None

    resolved = resolve_client(em.agency_id)
    if resolved is None:
        # Honest: no AI configured → don't fabricate. Inbox stays un-drafted.
        return None

    context = _context_block(em)
    template_hint = ""
    if rule.template_id and rule.template:
        template_hint = (
            f"\n\nUse this template as the structural basis, adapting it to the "
            f"message:\n---\n{rule.template.body[:1500]}\n---"
        )
    grounding = f"\n\nGrounding facts (do not contradict, do not invent beyond these):\n{context}" if context else ""

    user_msg = (
        f"Incoming {em.get_intent_display().lower()} message from "
        f"{em.from_name or em.from_address}:\n---\n"
        f"Subject: {em.subject}\n{em.body_text}\n---\n"
        f"Draft a reply. Tone: {rule.tone}.{grounding}{template_hint}"
    )

    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": _smart_reply_prompt()},
                {"role": "user", "content": user_msg},
            ],
            max_tokens=420,
        )
    except Exception:  # noqa: BLE001 — provider error: stay honest, no draft.
        return None

    body = (content or "").strip()
    if not body:
        return None

    can_send = rule.auto_send and email_adapter_ready(em.agency_id)
    msg = Message.objects.create(
        agency_id=em.agency_id,
        contact=em.contact,
        related_property=em.related_property,
        direction=Message.Direction.OUTBOUND,
        channel=Message.Channel.EMAIL,
        # No email adapter exists yet, so `can_send` is False in practice and
        # this stays a reviewable draft — exactly the spec's default.
        status=Message.Status.QUEUED if can_send else Message.Status.DRAFT,
        subject=f"Re: {em.subject}" if em.subject else "Re:",
        body=body,
        to_address=em.from_address,
        from_address="",
        sent_at=timezone.now() if can_send else None,
    )

    em.auto_drafted = True
    em.save(update_fields=["auto_drafted"])
    return msg


def _smart_reply_prompt() -> str:
    """Imported lazily so a prompts.py edit can't break model import."""
    from apps.ai.prompts import SMART_REPLY

    return SMART_REPLY
