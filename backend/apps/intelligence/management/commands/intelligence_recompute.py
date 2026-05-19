"""Recompute Outcome rows for an agency by scanning existing data.

Usage:
    python manage.py intelligence_recompute <agency_id>

Idempotent — safe to run repeatedly (see recompute_outcomes).
"""

from django.core.management.base import BaseCommand, CommandError

from apps.agencies.models import Agency
from apps.intelligence.api import recompute_outcomes


class Command(BaseCommand):
    help = "Scan existing leads/properties and (re)derive Outcome rows for an agency."

    def add_arguments(self, parser):
        parser.add_argument("agency_id", type=int, help="Agency primary key")

    def handle(self, *args, **opts):
        agency_id = opts["agency_id"]
        if not Agency.objects.filter(id=agency_id).exists():
            raise CommandError(f"Agency {agency_id} does not exist")

        result = recompute_outcomes(agency_id)
        created = result["created"]
        totals = result["totals"]
        self.stdout.write(self.style.SUCCESS(f"Recomputed outcomes for agency {agency_id}:"))
        for kind in created:
            self.stdout.write(
                f"  {kind}: +{created[kind]} new (total {totals.get(kind, 0)})"
            )
