from django.contrib import admin

from .models import EntryMedia, Media, WorkMedia


@admin.register(Media)
class MediaAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "original_name",
        "media_type",
        "width",
        "height",
        "is_low_quality",
        "had_no_extension",
        "size_bytes",
        "created_at",
    )
    list_filter = ("media_type", "is_low_quality", "had_no_extension")
    search_fields = ("sha256", "original_name")
    raw_id_fields = ("uploader",)


@admin.register(EntryMedia)
class EntryMediaAdmin(admin.ModelAdmin):
    list_display = ("id", "entry", "media", "sort_order", "caption")
    search_fields = ("entry__title", "caption")
    raw_id_fields = ("entry", "media")


@admin.register(WorkMedia)
class WorkMediaAdmin(admin.ModelAdmin):
    list_display = ("id", "work", "media", "sort_order", "caption")
    search_fields = ("work__title", "caption")
    raw_id_fields = ("work", "media")
