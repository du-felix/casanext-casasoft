"""URL Configuration for casanext."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from .api import api
from apps.openapi.v1 import api_v1

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
    path("api/v1/", api_v1.urls),
    # D1 — public, server-rendered GEO agency websites. Mounted at the domain
    # root: per-agency pages live under ``/a/<slug>/`` and the site-wide
    # ``/robots.txt`` + ``/llms.txt`` crawler files sit at ``/`` (one include,
    # one ``website`` namespace — see apps/website/urls.py). Public, no auth.
    path("", include("apps.website.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
