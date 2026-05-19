"""Inbound email ingest + archive scan.

`ingest(agency, since=...)` is the single pipeline both the live inbox sync and
the deep archive scan run through:

    IMAP adapter.fetch()  ->  EmailMessage row (deduped by Message-ID)
        ->  INTENT classification (apps.ai.services.chat, INTENT prompt)
        ->  contact-linking  (B2 apps.contacts.linking.link_inbound if present,
                               else a self-contained fallback)
        ->  auto-responder   (A3 apps.communications.autoresponder.process if
                               present — optional, never fatal)

It is deliberately synchronous for the demo. Celery is a clean later seam:
wrap `ingest()` in a task and call it from a beat schedule. (TODO: Celery.)

The archive scan additionally *recovers* dormant contacts/leads: when an old
email matches a contact whose status is dormant/archived (or a contact with no
open lead), it flags the EmailMessage `is_recovered=True` and creates a
`Lead(source=other)` so the broker sees "we already know this person".
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from django.utils import timezone

from apps.integrations.adapters import get_adapter
from apps.integrations.models import IntegrationCredential

from .models import EmailMessage

_SUBJECT_PREFIX = re.compile(r"^\s*(re|fw|fwd|aw|tr)\s*:\s*", re.IGNORECASE)


@dataclass
class ScanResult:
    fetched: int = 0
    created: int = 0
    duplicates: int = 0
    contacts_linked: int = 0
    contacts_created: int = 0
    recovered: int = 0
    classified: int = 0
    errors: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "fetched": self.fetched,
            "created": self.created,
            "duplicates": self.duplicates,
            "contacts_linked": self.contacts_linked,
            "contacts_created": self.contacts_created,
            "recovered": self.recovered,
            "classified": self.classified,
            "errors": self.errors[:20],
        }


def _imap_config(agency_id: int) -> dict | None:
    cred = (
        IntegrationCredential.objects.filter(
            agency_id=agency_id, provider__slug="imap", status="configured"
        )
        .select_related("provider")
        .first()
    )
    return cred.config_json if cred and cred.config_json else None


def _normalize_subject(subject: str) -> str:
    s = subject or ""
    prev = None
    while prev != s:
        prev = s
        s = _SUBJECT_PREFIX.sub("", s).strip()
    return s.lower()[:90]


def _classify_intent(agency_id: int, subject: str, body: str) -> tuple[str, str]:
    """Best-effort INTENT classification. Returns (intent, summary). Falls back
    to ("general", "") when AI is unconfigured or errors — ingest must not
    fail because the classifier is down."""
    try:
        from apps.ai.prompts import INTENT
        from apps.ai.services import chat, resolve_client
    except Exception:  # noqa: BLE001
        return "general", ""
    resolved = resolve_client(agency_id)
    if resolved is None:
        return "general", ""
    text = f"Subject: {subject}\n\n{(body or '')[:4000]}"
    try:
        content, _meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": INTENT},
                {"role": "user", "content": text},
            ],
            max_tokens=160,
            temperature=0.0,
            response_format={"type": "json_object"},
        )
        try:
            parsed = json.loads(content)
        except json.JSONDecodeError:
            start, end = content.find("{"), content.rfind("}")
            parsed = json.loads(content[start : end + 1]) if start >= 0 < end else {}
        intent = parsed.get("intent")
        valid = {c[0] for c in EmailMessage.Intent.choices}
        if intent not in valid:
            intent = "general"
        return intent, str(parsed.get("summary") or "").strip()[:400]
    except Exception:  # noqa: BLE001
        return "general", ""


def _link_contact(agency, em: EmailMessage) -> tuple[bool, bool]:
    """Attach a Contact to the EmailMessage.

    Prefers the B2 helper (`apps.contacts.linking.link_inbound`) when that
    module has shipped; otherwise a self-contained email/name match + create.
    Returns (linked_to_existing, created_new).
    """
    # B2 path — use it if present so behaviour stays consistent once merged.
    try:
        from apps.contacts.linking import link_inbound  # type: ignore

        contact = link_inbound(agency, em)
        if contact is not None:
            existed = bool(getattr(contact, "_link_existing", True))
            em.contact = contact
            return existed, not existed
    except ImportError:
        pass
    except Exception:  # noqa: BLE001 — never let linking break ingest
        pass

    from apps.contacts.models import Contact

    addr = (em.from_address or "").strip().lower()
    if not addr:
        return False, False
    existing = (
        Contact.objects.filter(agency=agency, email__iexact=addr).first()
        if addr
        else None
    )
    if existing:
        em.contact = existing
        return True, False

    name = (em.from_name or "").strip()
    first, last = "", ""
    if name:
        parts = name.split()
        first = parts[0]
        last = " ".join(parts[1:]) if len(parts) > 1 else ""
    contact = Contact.objects.create(
        agency=agency,
        kind=Contact.Kind.PROSPECT,
        first_name=first[:80],
        last_name=last[:80],
        email=addr[:254],
        source="email-archive-scan",
    )
    em.contact = contact
    return False, True


def _maybe_recover(agency, em: EmailMessage) -> bool:
    """Archive-scan only: if the linked contact is dormant/archived or has no
    open lead, mark this message recovered and open a Lead so the broker
    notices a re-engageable relationship. Idempotent (won't double-create)."""
    contact = em.contact
    if contact is None:
        return False
    from apps.leads.models import Lead

    has_open_lead = Lead.objects.filter(
        agency=agency, contact=contact
    ).exclude(stage__in=["won", "lost"]).exists()
    is_dormant = contact.status in ("dormant", "archived")
    if not (is_dormant or not has_open_lead):
        return False

    em.is_recovered = True
    if not Lead.objects.filter(
        agency=agency, contact=contact, source="other", title__startswith="Recovered:"
    ).exists():
        Lead.objects.create(
            agency=agency,
            contact=contact,
            title=f"Recovered: {contact.display_name or em.from_address}"[:200],
            stage="new",
            source="other",
            notes=f"Auto-opened by email archive scan from a {em.received_at.date()} message: "
            f"{(em.subject or '')[:160]}",
        )
    return True


def _run_autoresponder(em: EmailMessage) -> None:
    """A3 hook — optional. Never fatal."""
    try:
        from apps.communications.autoresponder import process  # type: ignore
    except ImportError:
        return
    except Exception:  # noqa: BLE001
        return
    try:
        process(em)
    except Exception:  # noqa: BLE001
        pass


def ingest(agency, since: datetime | None = None, *, recover: bool = False,
           progress=None) -> ScanResult:
    """Pull mail for `agency` via the IMAP adapter and persist EmailMessage rows.

    `since`     — only fetch messages on/after this datetime (defaults 30 days).
    `recover`   — archive-scan mode: flag/resurrect dormant contacts + leads.
    `progress`  — optional callable(ScanResult) invoked every 25 messages so a
                  management command can print a live count.
    """
    result = ScanResult()
    agency_id = agency.id if hasattr(agency, "id") else int(agency)
    if not hasattr(agency, "id"):
        from apps.agencies.models import Agency

        agency = Agency.objects.get(id=agency_id)

    config = _imap_config(agency_id)
    if config is None:
        result.errors.append(
            "IMAP not configured — connect a mailbox in Settings → Integrations."
        )
        return result

    adapter = get_adapter("imap")
    if adapter is None or not hasattr(adapter, "fetch"):
        result.errors.append("IMAP adapter unavailable on this server.")
        return result

    if since is None:
        since = timezone.now() - timedelta(days=30)

    try:
        stream = adapter.fetch(config, since)
    except ValueError as e:
        result.errors.append(str(e))
        return result
    except Exception as e:  # noqa: BLE001
        result.errors.append(f"{type(e).__name__}: {e}")
        return result

    for raw in stream:
        result.fetched += 1
        try:
            received = raw.get("received_at")
            if received and received < since:
                continue

            msg_id = (raw.get("message_id") or "").strip()
            if msg_id and EmailMessage.objects.filter(
                agency=agency, source_message_id=msg_id
            ).exists():
                result.duplicates += 1
                continue

            thread = _normalize_subject(raw.get("thread_subject") or raw.get("subject") or "")
            em = EmailMessage(
                agency=agency,
                folder=EmailMessage.Folder.INBOX,
                channel=EmailMessage.Channel.EMAIL,
                thread_id=thread,
                source_message_id=msg_id[:400],
                from_name=(raw.get("from_name") or "")[:200],
                from_address=(raw.get("from_address") or "")[:200],
                subject=(raw.get("subject") or "")[:400],
                body_text=raw.get("body_text") or "",
                body_html=raw.get("body_html") or "",
                received_at=received or timezone.now(),
                read=bool(recover),  # backfilled archive starts read; live sync unread
            )

            intent, summary = _classify_intent(
                agency_id, em.subject, em.body_text or em.body_html
            )
            em.intent = intent
            em.ai_summary = summary
            if intent != "general" or summary:
                result.classified += 1

            linked, created = _link_contact(agency, em)
            if linked:
                result.contacts_linked += 1
            if created:
                result.contacts_created += 1

            if recover and _maybe_recover(agency, em):
                result.recovered += 1

            em.save()
            if em.contact_id:
                # persist contact mutations made by _maybe_recover/_link_contact
                em.contact.save()
            result.created += 1

            _run_autoresponder(em)
        except Exception as e:  # noqa: BLE001
            result.errors.append(f"{type(e).__name__}: {e}")
        finally:
            if progress and result.fetched % 25 == 0:
                progress(result)

    if progress:
        progress(result)
    return result
