"""Deep email-archive scan.

    uv run python manage.py scan_inbox <agency-id|agency-slug> --since=10y

Mines a connected IMAP mailbox going back `--since`, deduping by Message-ID,
classifying intent, linking/creating contacts, and recovering dormant
contacts/leads (flagged "recovered"). Runs synchronously with a live progress
count. Celery is a clean later seam — wrap `ingest()` in a task.
"""

from __future__ import annotations

import re
import sys

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone
from datetime import timedelta

from apps.agencies.models import Agency
from apps.communications.ingest import ingest

_SINCE = re.compile(r"^\s*(\d+)\s*([dwmy])\s*$", re.IGNORECASE)
_UNIT_DAYS = {"d": 1, "w": 7, "m": 30, "y": 365}


def _parse_since(s: str) -> timedelta:
    m = _SINCE.match(s or "")
    if not m:
        raise CommandError(
            f"--since must look like 10y / 18m / 90d / 6w (got {s!r})."
        )
    return timedelta(days=int(m.group(1)) * _UNIT_DAYS[m.group(2).lower()])


class Command(BaseCommand):
    help = "Deep-scan a connected IMAP archive: classify, link, recover dormant contacts/leads."

    def add_arguments(self, parser):
        parser.add_argument("agency", help="Agency id or slug")
        parser.add_argument(
            "--since", default="10y", help="Look-back window: 10y / 18m / 90d / 6w (default 10y)"
        )

    def handle(self, *args, **opts):
        ident = str(opts["agency"])
        agency = (
            Agency.objects.filter(id=int(ident)).first()
            if ident.isdigit()
            else Agency.objects.filter(slug=ident).first()
        )
        if agency is None:
            raise CommandError(f"No agency matching {ident!r}.")

        delta = _parse_since(opts["since"])
        since = timezone.now() - delta
        self.stdout.write(
            self.style.NOTICE(
                f"Scanning {agency.name} archive since {since.date()} "
                f"(--since={opts['since']}). Synchronous — Celery TODO."
            )
        )

        def progress(r):
            sys.stdout.write(
                f"\r  fetched={r.fetched} created={r.created} dup={r.duplicates} "
                f"linked={r.contacts_linked} new={r.contacts_created} "
                f"recovered={r.recovered}   "
            )
            sys.stdout.flush()

        result = ingest(agency, since=since, recover=True, progress=progress)
        sys.stdout.write("\n")

        for line in result.errors:
            self.stderr.write(self.style.WARNING(f"  ! {line}"))

        self.stdout.write(
            self.style.SUCCESS(
                "Done — "
                f"{result.created} new messages, "
                f"{result.duplicates} dupes skipped, "
                f"{result.contacts_linked} linked, "
                f"{result.contacts_created} contacts created, "
                f"{result.recovered} dormant contacts/leads recovered, "
                f"{result.classified} AI-classified."
            )
        )
        if result.created == 0 and result.errors:
            raise CommandError("Scan produced nothing — see warnings above.")
