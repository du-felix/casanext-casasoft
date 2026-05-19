"""URL patterns for the public agency website (D1).

Mounted in casanext/urls.py at path("a/", include("apps.website.urls"))
and at root for /robots.txt.

Public routes (no auth):
  /a/<slug>/                        agency landing
  /a/<slug>/listing/<id>/           single listing
  /a/<slug>/sitemap.xml             per-agency sitemap
  /a/<slug>/feed.json               JSON feed
  /a/<slug>/llms.txt                LLM-crawler index
  /robots.txt                       global robots file (also registered at root in casanext/urls.py)
"""

from django.urls import path

from . import views

# These patterns are included under path("a/", ...) so the <slug> patterns
# become /a/<slug>/...
urlpatterns = [
    path("<slug:slug>/", views.agency_landing, name="website_agency_landing"),
    path("<slug:slug>/listing/<int:listing_id>/", views.listing_detail, name="website_listing_detail"),
    path("<slug:slug>/project/<slug:project_slug>/", views.project_microsite, name="website_project_microsite"),
    path("<slug:slug>/sitemap.xml", views.agency_sitemap, name="website_agency_sitemap"),
    path("<slug:slug>/feed.json", views.agency_feed_json, name="website_agency_feed"),
    path("<slug:slug>/llms.txt", views.agency_llms_txt, name="website_agency_llms"),
]
