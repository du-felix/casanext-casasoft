"""B2 — Contact auto-linking across listings.

`link_inbound(email_message)` is the single seam every inbound-email path
calls: the seed builder today, the IMAP adapter (B4) tomorrow. It:

1. Matches the sender (`from_address` / phone in body) to an existing
   `Contact` using the same heuristic as the duplicate-checker
   (`apps.contacts.api.check_duplicates`): exact email, else exact
   first+last name. Creates a lightweight prospect Contact if none.
2. Sets `EmailMessage.contact` (FK already exists — we do NOT add fields to
   communications models).
3. Computes a stable `thread_id` from `(contact, normalized-subject)` so
   replies/inquiries about the same listing group together.
4. Triggers the B1 buyer-profile refresh (debounced) so cross-listing
   behaviour evolves the profile.

No new model. Idempotent: re-running on the same message is safe.
"""

from __future__ import annotations

import hashlib
import logging
import re

from django.db.models import Q

from .models import Contact

logger = logging.getLogger(__name__)

_RE_PREFIX = re.compile(r"^\s*(re|fw|fwd|aw|wg|tr)\s*:\s*", re.IGNORECASE)
_RE_WS = re.compile(r"\s+")
_RE_EMAIL = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")


def normalize_subject(subject: str) -> str:
    """Strip Re:/Fwd:/Aw: prefixes (recursively) and collapse whitespace."""
    s = subject or ""
    prev = None
    while prev != s:
        prev = s
        s = _RE_PREFIX.sub("", s)
    return _RE_WS.sub(" ", s).strip().lower()


def compute_thread_id(contact: Contact | None, subject: str) -> str:
    """Stable id keyed on (contact, normalized subject).

    Contact-keyed (not just subject) so two different people emailing
    "Visit request" don't collapse into one thread. Falls back to the raw
    sender hash when no contact resolved.
    """
    key = normalize_subject(subject) or "(no subject)"
    anchor = f"c{contact.pk}" if contact else "anon"
    digest = hashlib.sha1(f"{anchor}|{key}".encode()).hexdigest()[:16]
    return f"t-{anchor}-{digest}"


def _name_from_address(from_name: str, from_address: str) -> tuple[str, str]:
    """Best-effort first/last from a display name, else the email local-part."""
    raw = (from_name or "").strip()
    if not raw and from_address:
        raw = from_address.split("@")[0].replace(".", " ").replace("_", " ").strip()
    parts = [p for p in raw.split() if p]
    if not parts:
        return ("", "")
    if len(parts) == 1:
        return (parts[0][:80], "")
    return (parts[0][:80], " ".join(parts[1:])[:80])


def match_contact(agency_id: int, from_address: str, from_name: str = "", phone: str = "") -> Contact | None:
    """Reuse the duplicate-check heuristic: email → phone → exact full name."""
    email = (from_address or "").strip().lower()
    base = Contact.objects.filter(agency_id=agency_id)

    if email:
        m = base.filter(email__iexact=email).order_by("pk").first()
        if m:
            return m

    phone = (phone or "").strip()
    if phone:
        m = base.filter(Q(phone=phone) | Q(mobile=phone)).order_by("pk").first()
        if m:
            return m

    first, last = _name_from_address(from_name, from_address)
    full = f"{first} {last}".strip()
    if first and last and len(full) > 3:
        m = (
            base.filter(first_name__iexact=first, last_name__iexact=last)
            .order_by("pk")
            .first()
        )
        if m:
            return m
    return None


def _find_phone(*texts: str) -> str:
    for t in texts:
        if not t:
            continue
        m = re.search(r"(\+?\d[\d\s/().\-]{6,}\d)", t)
        if m:
            return re.sub(r"[^\d+]", "", m.group(1))
    return ""


def link_inbound(email_message, *, refresh_profile: bool = True) -> Contact | None:
    """The B4-IMAP / seed seam. Resolve+attach a Contact, set thread_id.

    `email_message` is an unsaved-or-saved `communications.EmailMessage`.
    We only touch its `contact` and `thread_id` fields (both pre-existing)
    and call `.save()` with `update_fields` when it already has a pk.
    Returns the linked Contact (or None if address unusable).
    """
    agency_id = email_message.agency_id
    if not agency_id:
        return None

    phone = _find_phone(email_message.body_text, email_message.from_name)
    contact = match_contact(
        agency_id,
        email_message.from_address,
        email_message.from_name,
        phone,
    )

    if contact is None:
        addr = (email_message.from_address or "").strip()
        if not addr or not _RE_EMAIL.fullmatch(addr):
            # No usable identity — still thread it, but don't create junk.
            email_message.thread_id = compute_thread_id(None, email_message.subject)
            if email_message.pk:
                email_message.save(update_fields=["thread_id"])
            return None
        first, last = _name_from_address(email_message.from_name, addr)
        contact = Contact.objects.create(
            agency_id=agency_id,
            kind=Contact.Kind.PROSPECT,
            status=Contact.Status.ACTIVE,
            first_name=first,
            last_name=last,
            email=addr,
            phone=phone,
            source="inbox",
            tags=["auto-linked"],
        )

    email_message.contact = contact
    email_message.thread_id = compute_thread_id(contact, email_message.subject)
    if email_message.pk:
        email_message.save(update_fields=["contact", "thread_id"])

    if refresh_profile:
        try:
            from .buyer_profile import maybe_refresh

            maybe_refresh(contact)
        except Exception:  # noqa: BLE001 — never block ingest
            logger.exception("buyer-profile refresh after link_inbound failed")

    return contact
