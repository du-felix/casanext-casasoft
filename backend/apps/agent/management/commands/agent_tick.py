"""Run one agent scan for an agency from the CLI.

    uv run python manage.py agent_tick <agency_id>

# TODO: cron/Celery — schedule this per-agency (e.g. Celery beat or a
# system cron hitting `manage.py agent_tick`) once execution policy is set.
"""

from django.core.management.base import BaseCommand, CommandError

from apps.agent.runner import tick


class Command(BaseCommand):
    help = "Run one read-only agent tick for an agency, emitting proposed actions."

    def add_arguments(self, parser):
        parser.add_argument("agency_id", type=int)

    def handle(self, *args, **options):
        agency_id = options["agency_id"]
        try:
            created = tick(agency_id)
        except Exception as e:  # noqa: BLE001
            raise CommandError(f"tick failed for agency {agency_id}: {e}")
        total_new = sum(v for v in created.values() if v > 0)
        self.stdout.write(
            self.style.SUCCESS(
                f"agent_tick agency={agency_id}: {total_new} new proposal(s) "
                f"{ {k: v for k, v in created.items() if v} }"
            )
        )
