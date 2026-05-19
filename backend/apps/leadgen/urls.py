"""URL patterns for server-rendered public leadgen pages.

Included in backend/casanext/urls.py so landing pages are served
as crawlable HTML alongside the SPA and the /api/ prefix:

    path("", include("apps.leadgen.urls")),

Public landing pages are available at:
    /a/<agency_slug>/lp/<landing_slug>/
"""

from django.urls import path

from .views import public_landing_page

urlpatterns = [
    path(
        "a/<slug:agency_slug>/lp/<slug:landing_slug>/",
        public_landing_page,
        name="leadgen-landing-page",
    ),
]
