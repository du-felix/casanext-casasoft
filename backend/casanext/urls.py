"""URL Configuration for casanext."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path

from .api import api
from apps.openapi.api import v1_api

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
    # Versioned public API — API-key auth only, no session cookies.
    # OpenAPI schema auto-served at /api/v1/openapi.json by Ninja.
    path("api/v1/", v1_api.urls),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
