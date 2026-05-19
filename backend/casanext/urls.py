"""URL Configuration for casanext."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from .api import api
from apps.openapi.api import v1_api
from apps.website.views import robots_txt

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
    # Versioned public API — API-key auth only, no session cookies.
    # OpenAPI schema auto-served at /api/v1/openapi.json by Ninja.
    path("api/v1/", v1_api.urls),
    # D1 — server-rendered, crawlable public agency websites (no auth, no React).
    path("a/", include("apps.website.urls")),
    # G4 — server-rendered public lead-gen landing pages (/a/<slug>/lp/<slug>/).
    path("", include("apps.leadgen.urls")),
    path("robots.txt", robots_txt, name="robots_txt"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
