"""Django admin registrations for apps.website."""

from django.contrib import admin

from .models import WebsiteConfig, WebsitePageCache


@admin.register(WebsiteConfig)
class WebsiteConfigAdmin(admin.ModelAdmin):
    list_display = ("agency", "is_public", "custom_domain", "updated_at")
    list_filter = ("is_public",)
    search_fields = ("agency__name", "agency__slug", "custom_domain")


@admin.register(WebsitePageCache)
class WebsitePageCacheAdmin(admin.ModelAdmin):
    list_display = ("agency", "path", "updated_at")
    list_filter = ("agency",)
    search_fields = ("path", "summary")
    readonly_fields = ("updated_at",)
