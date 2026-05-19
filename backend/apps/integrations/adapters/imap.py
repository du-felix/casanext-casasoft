"""Generic IMAP mailbox adapter.

Same narrow contract as the other adapters:
- `test(config) -> (ok, message)`        — log in, SELECT INBOX, log out.
- `fetch(config, since) -> iterator[dict]` — yield parsed messages newer than
  `since` (a timezone-aware datetime). Each dict is the data contract the
  `apps.communications.ingest` pipeline persists into `EmailMessage`.

No partner contract is needed — IMAP is an open protocol — so the provider is
`adapter_status="ready"`. Pure stdlib (`imaplib` + `email`); no new deps.

Config schema (already seeded as the `imap` provider):
  {host, port, username, password, smtp_host, smtp_port}
We only use the IMAP side (host/port/username/password) here; SMTP is for the
outbound path wired separately.
"""

from __future__ import annotations

import email
import imaplib
from datetime import datetime, timezone as _tz
from email.header import decode_header, make_header
from email.utils import parsedate_to_datetime
from typing import Iterator


def _conn(config: dict) -> imaplib.IMAP4:
    host = config.get("host")
    if not host:
        raise ValueError("IMAP host missing — add it in Settings → Integrations.")
    port = int(config.get("port") or 993)
    username = config.get("username") or ""
    password = config.get("password") or ""
    if not username or not password:
        raise ValueError("IMAP username/password missing.")
    # 993 = implicit TLS (the common case). 143 → STARTTLS.
    if port == 143:
        m: imaplib.IMAP4 = imaplib.IMAP4(host, port)
        m.starttls()
    else:
        m = imaplib.IMAP4_SSL(host, port)
    m.login(username, password)
    return m


def test(config: dict) -> tuple[bool, str]:
    """Confirm the credentials let us log in and open the INBOX."""
    try:
        m = _conn(config)
    except Exception as e:  # noqa: BLE001
        return False, f"{type(e).__name__}: {e}"
    try:
        typ, _ = m.select("INBOX", readonly=True)
        if typ != "OK":
            return False, "Logged in, but could not open INBOX."
        return True, "OK — IMAP login + INBOX access confirmed"
    except Exception as e:  # noqa: BLE001
        return False, f"{type(e).__name__}: {e}"
    finally:
        try:
            m.logout()
        except Exception:  # noqa: BLE001
            pass


def _decode(raw) -> str:
    if raw is None:
        return ""
    try:
        return str(make_header(decode_header(raw)))
    except Exception:  # noqa: BLE001
        return str(raw)


def _body_text(msg: email.message.Message) -> tuple[str, str]:
    """Return (text, html). Prefers text/plain; keeps text/html if present."""
    text, html = "", ""
    if msg.is_multipart():
        for part in msg.walk():
            ctype = part.get_content_type()
            disp = str(part.get("Content-Disposition") or "")
            if "attachment" in disp:
                continue
            try:
                payload = part.get_payload(decode=True)
            except Exception:  # noqa: BLE001
                continue
            if payload is None:
                continue
            charset = part.get_content_charset() or "utf-8"
            try:
                decoded = payload.decode(charset, errors="replace")
            except (LookupError, UnicodeDecodeError):
                decoded = payload.decode("utf-8", errors="replace")
            if ctype == "text/plain" and not text:
                text = decoded
            elif ctype == "text/html" and not html:
                html = decoded
    else:
        payload = msg.get_payload(decode=True)
        if payload is not None:
            charset = msg.get_content_charset() or "utf-8"
            try:
                decoded = payload.decode(charset, errors="replace")
            except (LookupError, UnicodeDecodeError):
                decoded = payload.decode("utf-8", errors="replace")
            if msg.get_content_type() == "text/html":
                html = decoded
            else:
                text = decoded
    return text.strip(), html.strip()


def fetch(config: dict, since: datetime) -> Iterator[dict]:
    """Yield messages received on/after `since` from the INBOX.

    Each yielded dict:
      {message_id, from_name, from_address, subject, body_text, body_html,
       received_at (aware datetime), thread_subject}
    The caller dedupes on `message_id` and persists EmailMessage rows.
    """
    m = _conn(config)
    try:
        typ, _ = m.select("INBOX", readonly=True)
        if typ != "OK":
            return
        # IMAP SINCE granularity is a date (not a time) — we over-fetch by a
        # day and let the caller filter precisely on received_at.
        since_str = since.strftime("%d-%b-%Y")
        typ, data = m.search(None, "SINCE", since_str)
        if typ != "OK" or not data or not data[0]:
            return
        ids = data[0].split()
        for num in ids:
            typ, msg_data = m.fetch(num, "(RFC822)")
            if typ != "OK" or not msg_data or not msg_data[0]:
                continue
            raw = msg_data[0][1]
            if not raw:
                continue
            msg = email.message_from_bytes(raw)

            received = None
            date_hdr = msg.get("Date")
            if date_hdr:
                try:
                    received = parsedate_to_datetime(date_hdr)
                except Exception:  # noqa: BLE001
                    received = None
            if received is None:
                received = datetime.now(_tz.utc)
            if received.tzinfo is None:
                received = received.replace(tzinfo=_tz.utc)

            from_hdr = _decode(msg.get("From"))
            from_name, from_address = "", from_hdr
            if "<" in from_hdr and ">" in from_hdr:
                from_name = from_hdr.split("<", 1)[0].strip().strip('"')
                from_address = from_hdr.split("<", 1)[1].split(">", 1)[0].strip()
            from_address = from_address.strip()

            subject = _decode(msg.get("Subject"))
            text, html = _body_text(msg)
            message_id = (msg.get("Message-ID") or "").strip()

            yield {
                "message_id": message_id,
                "from_name": from_name,
                "from_address": from_address,
                "subject": subject,
                "body_text": text,
                "body_html": html,
                "received_at": received,
                "thread_subject": subject,
            }
    finally:
        try:
            m.logout()
        except Exception:  # noqa: BLE001
            pass
