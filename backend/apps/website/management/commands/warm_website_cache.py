"""Management command: warm_website_cache

Pre-warms WebsitePageCache rows for all public agency sites.

Usage:
    uv run python manage.py warm_website_cache
    uv run python manage.py warm_website_cache --agency=mueller-immobilien
    uv run python manage.py warm_website_cache --force   # re-compute existing rows

What it does:
- For each public agency (WebsiteConfig.is_public=True):
  - Upserts a WebsitePageCache row for the agency landing page.
  - Upserts a WebsitePageCache row for each active, published listing.
  - Populates the 'summary' field with a deterministic factual description
    (no LLM call — see models.py for the prose_json seam for future AI prose).

NOTE: AI neighborhood prose (WebsitePageCache.prose_json) is intentionally
NOT generated here. That is a separate team's deliverable per the D1 spec.
The prose_json column is the seam; leave it NULL until the AI enrichment pass.
"""

from django.core.management.base import BaseCommand, CommandError

from apps.agencies.models import Agency
from apps.projects.models import Project
from apps.properties.models import PropertyMedia, PropertyStatus, Property
from apps.website.models import WebsiteConfig, WebsitePageCache


def _listing_summary(prop: Property, agency: Agency) -> str:
    """Deterministic one-paragraph factual summary — no LLM."""
    parts = [prop.title]
    if prop.property_type:
        parts.append(prop.get_property_type_display())
    if prop.rooms:
        parts.append(f"{prop.rooms} rooms")
    if prop.living_surface:
        parts.append(f"{prop.living_surface} m²")
    if prop.city:
        parts.append(f"in {prop.city}")
    if prop.zip_code:
        parts.append(f"({prop.zip_code})")
    if prop.price and not prop.price_on_request:
        formatted = f"{int(prop.price):,}".replace(",", "'")
        parts.append(f"— {prop.currency} {formatted}")
    elif prop.price_on_request:
        parts.append("— Preis auf Anfrage")
    parts.append(f"listed by {agency.name}")
    base = " ".join(parts) + "."
    if prop.description:
        short = prop.description[:200].strip()
        if len(prop.description) > 200:
            short += "…"
        return base + " " + short
    return base


def _project_summary(project: Project) -> str:
    """Deterministic one-paragraph project summary — no LLM."""
    parts = [project.name]
    if project.get_status_display():
        parts.append(project.get_status_display())
    if project.city:
        parts.append(f"in {project.city}")
        if project.zip_code:
            parts.append(f"({project.zip_code})")
    unit_count = project.properties.count()
    available = project.properties.filter(status=PropertyStatus.ACTIVE).count()
    if unit_count:
        parts.append(f"— {unit_count} unit(s), {available} available")
    if project.completion_date:
        parts.append(f"completion {project.completion_date.strftime('%B %Y')}")
    base = ", ".join(parts) + "."
    if project.description:
        short = project.description[:200].strip()
        if len(project.description) > 200:
            short += "…"
        return base + " " + short
    return base


def _agency_summary(agency: Agency, listing_count: int) -> str:
    parts = [f"{agency.name}"]
    if agency.city:
        parts.append(f"based in {agency.city}")
    if agency.zip_code:
        parts.append(f"({agency.zip_code})")
    parts.append(f"— {listing_count} active listing(s)")
    if agency.email:
        parts.append(f"Contact: {agency.email}")
    if agency.phone:
        parts.append(f"Tel: {agency.phone}")
    return ", ".join(parts) + "."


class Command(BaseCommand):
    help = "Pre-warm WebsitePageCache rows (factual summaries, no LLM) for public agency sites."

    def add_arguments(self, parser):
        parser.add_argument(
            "--agency",
            type=str,
            default=None,
            help="Slug of a specific agency to warm (default: all public agencies).",
        )
        parser.add_argument(
            "--force",
            action="store_true",
            default=False,
            help="Re-compute and overwrite existing cache rows.",
        )

    def handle(self, *args, **options):
        agency_slug = options["agency"]
        force = options["force"]

        configs = WebsiteConfig.objects.filter(is_public=True).select_related("agency")
        if agency_slug:
            configs = configs.filter(agency__slug=agency_slug)
            if not configs.exists():
                raise CommandError(
                    f"No public WebsiteConfig found for slug '{agency_slug}'. "
                    "Check that the agency exists and is_public=True."
                )

        total_agencies = configs.count()
        self.stdout.write(f"Warming cache for {total_agencies} public agency site(s)…")

        total_rows = 0
        for cfg in configs:
            agency = cfg.agency
            listings = list(
                Property.objects.filter(
                    agency=agency,
                    status=PropertyStatus.ACTIVE,
                    is_published=True,
                ).order_by("-updated_at")
            )

            # Agency landing page
            landing_path = f"/a/{agency.slug}/"
            summary = _agency_summary(agency, len(listings))
            cache, created = WebsitePageCache.objects.get_or_create(
                agency=agency,
                path=landing_path,
                defaults={"summary": summary},
            )
            if force and not created:
                cache.summary = summary
                cache.save(update_fields=["summary", "updated_at"])
            total_rows += 1

            # Per-listing pages
            for prop in listings:
                listing_path = f"/a/{agency.slug}/listing/{prop.pk}/"
                listing_summary = _listing_summary(prop, agency)
                lc, lc_created = WebsitePageCache.objects.get_or_create(
                    agency=agency,
                    path=listing_path,
                    defaults={"summary": listing_summary},
                )
                if force and not lc_created:
                    lc.summary = listing_summary
                    lc.save(update_fields=["summary", "updated_at"])
                total_rows += 1

            # G2: project microsite pages
            projects = list(
                Project.objects.filter(agency=agency).prefetch_related("properties")
            )
            for project in projects:
                project_path = f"/a/{agency.slug}/project/{project.slug}/"
                proj_summary = _project_summary(project)
                pc, pc_created = WebsitePageCache.objects.get_or_create(
                    agency=agency,
                    path=project_path,
                    defaults={"summary": proj_summary},
                )
                if force and not pc_created:
                    pc.summary = proj_summary
                    pc.save(update_fields=["summary", "updated_at"])
                total_rows += 1

            self.stdout.write(
                f"  {agency.name} ({agency.slug}): {len(listings)} listing(s), "
                f"{len(projects)} project(s) warmed."
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Done. {total_rows} WebsitePageCache row(s) upserted across {total_agencies} agency site(s)."
            )
        )
