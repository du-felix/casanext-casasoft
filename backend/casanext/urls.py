"""URL Configuration for casanext."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path

from .api import api
from apps.website.views import agency_landing

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
    # G3 / D1 — server-rendered public agency site (crawlable, GEO-optimised).
    # Unauthenticated. Theme vars injected from WebsiteTheme if one exists.
    path("a/<slug:agency_slug>/", agency_landing, name="agency_landing"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
