"""Pre-warm AI prose for a public agency website (D1).

    uv run python manage.py prewarm_website <agency-slug> [--force]

Generates (or refreshes) the persona-neutral narrative for every public
listing into :class:`WebsitePageCache` so that crawler / LLM hits on the
public pages NEVER trigger a live model call. This is the only place that
performs LLM calls for the website — the views are strictly read-from-cache.

Idempotent: fresh (< 24h TTL) rows are skipped unless ``--force``. Honest:
when no AI provider is configured the non-AI fallback prose is cached and
reported as such — the command never fabricates and never errors out the
whole run on one bad listing.
"""

from __future__ import annotations

from django.core.management.base import BaseCommand, CommandError

from apps.agencies.models import Agency

from ...content import generate_listing_narrative
from ...models import WebsitePageCache, WebsiteSettings


class Command(BaseCommand):
    help = "Pre-warm cached AI prose for an agency's public GEO website."

    def add_arguments(self, parser):
        parser.add_argument("slug", help="Agency.slug to pre-warm.")
        parser.add_argument(
            "--force",
            action="store_true",
            help="Regenerate even cache rows still within their 24h TTL.",
        )

    def handle(self, *args, **opts):
        slug = opts["slug"]
        force = opts["force"]

        agency = Agency.objects.filter(slug=slug).first()
        if agency is None:
            raise CommandError(f"No agency with slug {slug!r}.")

        settings_row = WebsiteSettings.for_agency(agency)
        props = list(
            settings_row.public_property_queryset().prefetch_related("media")
        )
        if not settings_row.enabled:
            self.stdout.write(
                self.style.WARNING(
                    f"Website for {slug!r} is currently disabled — pre-warming "
                    f"anyway so it is ready the moment it is toggled on."
                )
            )
        if not props:
            self.stdout.write("No public listings to pre-warm.")
            return

        warmed = skipped = ai = fallback = 0
        for prop in props:
            row, _ = WebsitePageCache.objects.get_or_create(
                agency=agency,
                kind=WebsitePageCache.KIND_LISTING,
                key=str(prop.id),
            )
            if row.is_fresh() and not force:
                skipped += 1
                continue
            narrative, ai_used = generate_listing_narrative(agency, prop)
            row.content_json = narrative
            row.ai_generated = ai_used
            row.save(
                update_fields=["content_json", "ai_generated", "generated_at"]
            )
            warmed += 1
            if ai_used:
                ai += 1
            else:
                fallback += 1
            self.stdout.write(
                f"  warmed listing #{prop.id} {prop.reference} "
                f"({'AI' if ai_used else 'fallback'})"
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Done: {warmed} warmed ({ai} AI, {fallback} non-AI fallback), "
                f"{skipped} fresh-skipped, {len(props)} listings total."
            )
        )
