"""Admin for the public GEO website models (D1)."""

from django.contrib import admin

from .models import WebsitePageCache, WebsiteSettings


@admin.register(WebsiteSettings)
class WebsiteSettingsAdmin(admin.ModelAdmin):
    list_display = ("agency", "enabled", "listing_mode", "custom_domain")
    list_filter = ("enabled", "listing_mode")
    search_fields = ("agency__name", "agency__slug", "custom_domain")
    autocomplete_fields = ()


@admin.register(WebsitePageCache)
class WebsitePageCacheAdmin(admin.ModelAdmin):
    list_display = ("agency", "kind", "key", "ai_generated", "generated_at")
    list_filter = ("kind", "ai_generated")
    search_fields = ("agency__name", "agency__slug", "key")
    readonly_fields = ("generated_at", "created_at")
