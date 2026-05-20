"""Boot-time sanity check for prod deploys.

Prints one PASS / WARN / FAIL line per check, exits non-zero on any FAIL.
Optional in Procfile (e.g. `prod_sanity_check || true && migrate && …`);
mainly useful as a diagnostic step in Railway logs after a failed deploy.
"""

from __future__ import annotations

import sys

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import connection


GREEN = "\033[32m"
YELLOW = "\033[33m"
RED = "\033[31m"
RESET = "\033[0m"


class Command(BaseCommand):
    help = "Audit prod env config; exits non-zero if any check FAILs."

    def handle(self, *args, **opts):
        fails = 0
        warns = 0

        def emit(level, name, detail):
            nonlocal fails, warns
            colour = {"PASS": GREEN, "WARN": YELLOW, "FAIL": RED}[level]
            self.stdout.write(f"  {colour}{level:4}{RESET}  {name:30} {detail}")
            if level == "FAIL":
                fails += 1
            elif level == "WARN":
                warns += 1

        self.stdout.write("Prod sanity check:")

        # DEBUG
        if settings.DEBUG:
            emit("FAIL", "DEBUG", "is True — must be False in prod (set DEBUG=False env)")
        else:
            emit("PASS", "DEBUG", "False")

        # ALLOWED_HOSTS
        hosts = settings.ALLOWED_HOSTS
        if not hosts:
            emit("FAIL", "ALLOWED_HOSTS", "empty — set ALLOWED_HOSTS env")
        elif hosts == ["*"]:
            emit("WARN", "ALLOWED_HOSTS", "is ['*'] — open; lock down to real domains")
        else:
            emit("PASS", "ALLOWED_HOSTS", f"{len(hosts)} host(s): {hosts}")

        # Cookies
        cs = settings.COOKIE_SECURE
        ss = settings.COOKIE_SAMESITE
        if not settings.DEBUG and not cs:
            emit("FAIL", "COOKIE_SECURE", "is False in prod — cross-origin session cookies will not be sent")
        elif not settings.DEBUG and ss != "None":
            emit("WARN", "COOKIE_SAMESITE", f"is {ss!r} in prod — cross-origin SPA needs 'None'")
        else:
            emit("PASS", "Cookies", f"SameSite={ss} Secure={cs}")

        # CSRF trusted origins
        origins = settings.CSRF_TRUSTED_ORIGINS
        if not any("https://" in o for o in origins) and not settings.DEBUG:
            emit("WARN", "CSRF_TRUSTED_ORIGINS", "no https:// entries — your prod SPA origin will 403")
        else:
            emit("PASS", "CSRF_TRUSTED_ORIGINS", f"{len(origins)} origin(s)")

        # Infomaniak key origin
        import os

        key_set_via_env = "INFOMANIAK_API_KEY" in os.environ
        if not settings.INFOMANIAK_API_KEY:
            emit("WARN", "INFOMANIAK_API_KEY", "empty — AI features will return honest 'not configured'")
        elif key_set_via_env:
            emit("PASS", "INFOMANIAK_API_KEY", f"set via env (product {settings.INFOMANIAK_PRODUCT_ID})")
        else:
            emit(
                "WARN",
                "INFOMANIAK_API_KEY",
                "using hardcoded settings.py default — ROTATE and override via env",
            )

        # Email backend
        backend = getattr(settings, "EMAIL_BACKEND", "")
        if "console" in backend:
            emit(
                "WARN",
                "EMAIL_BACKEND",
                "console — emails will not be delivered; set SMTP_HOST + creds env",
            )
        elif "smtp" in backend.lower():
            emit("PASS", "EMAIL_BACKEND", f"{backend} via {getattr(settings,'EMAIL_HOST','?')}")
        else:
            emit("PASS", "EMAIL_BACKEND", backend or "(unset)")

        # Sentry
        if getattr(settings, "SENTRY_DSN", ""):
            emit("PASS", "SENTRY_DSN", "set — errors will report to Sentry")
        else:
            emit("WARN", "SENTRY_DSN", "unset — unhandled exceptions go only to gunicorn logs")

        # DB connectivity
        try:
            with connection.cursor() as cur:
                cur.execute("SELECT 1")
                cur.fetchone()
            emit("PASS", "Database", f"reachable ({connection.settings_dict.get('NAME','?')})")
        except Exception as exc:  # noqa: BLE001
            emit("FAIL", "Database", f"unreachable: {type(exc).__name__}: {exc}")

        # Pending migrations
        try:
            from django.db.migrations.loader import MigrationLoader

            loader = MigrationLoader(connection)
            from django.db.migrations.executor import MigrationExecutor

            executor = MigrationExecutor(connection)
            plan = executor.migration_plan(executor.loader.graph.leaf_nodes())
            if plan:
                emit("FAIL", "Migrations", f"{len(plan)} pending — run `manage.py migrate`")
            else:
                emit("PASS", "Migrations", "fully applied")
        except Exception as exc:  # noqa: BLE001
            emit("WARN", "Migrations", f"could not inspect: {exc}")

        # Summary
        if fails:
            self.stdout.write(self.style.ERROR(f"\n{fails} FAIL, {warns} WARN — exiting 1"))
            sys.exit(1)
        elif warns:
            self.stdout.write(self.style.WARNING(f"\n0 FAIL, {warns} WARN — startable but review warnings"))
        else:
            self.stdout.write(self.style.SUCCESS("\nAll checks PASS — prod env looks good"))
