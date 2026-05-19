"""App config for the public GEO website (D1).

This app is server-rendered Django (templates + plain views), NOT a Ninja
router. Architecture decision #4 in ``docs/audit/nestermind-gap-plan.md``: the
Vite SPA is not crawlable, so the citation-optimized public agency site lives
in real HTML returned by Django views mounted in ``casanext/urls.py``.
"""

from django.apps import AppConfig


class WebsiteConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.website"
    label = "website"
    verbose_name = "Public GEO website"
