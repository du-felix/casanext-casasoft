"""URL Configuration for casanext."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from .api import api
from apps.website.views import robots_txt

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
    # Public agency websites (D1 — server-rendered, crawlable)
    path("a/", include("apps.website.urls")),
    # Global robots.txt
    path("robots.txt", robots_txt, name="robots_txt"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
