"""URLconf for the public GEO agency website (D1).

Included ONCE from ``casanext/urls.py`` at the domain root with the
``website`` namespace. Two kinds of routes live here:

- Per-agency, slug-scoped, under ``a/<slug>/`` — the landing page, listing
  pages, per-site ``sitemap.xml`` and ``feed.json``.
- Site-wide plain-text crawler files at the domain root: ``robots.txt`` and
  ``llms.txt`` (crawlers only look for these at ``/``).

Keeping both in one urlconf (one ``include``, one namespace) means
``reverse("website:landing", ...)`` / ``reverse("website:llms")`` resolve
everywhere without namespace-collision gymnastics.

All routes are public + unauthenticated; the slug-scoping and the
404-on-disabled / 404-on-non-public-listing contract live in ``views``.
"""

from django.urls import path

from . import views

app_name = "website"

urlpatterns = [
    # Slug-scoped agency site.
    path("a/<slug:slug>/", views.landing, name="landing"),
    path("a/<slug:slug>/listing/<int:pk>/", views.listing, name="listing"),
    path("a/<slug:slug>/sitemap.xml", views.sitemap, name="sitemap"),
    path("a/<slug:slug>/feed.json", views.feed_json, name="feed"),
    # Domain-root crawler files.
    path("robots.txt", views.robots_txt, name="robots"),
    path("llms.txt", views.llms_txt, name="llms"),
]
