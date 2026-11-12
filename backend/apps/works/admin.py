from django.contrib import admin

from .models import Exhibition, ExhibitionItem, Work


@admin.register(Work)
class WorkAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "work_type", "author_name", "school", "status", "featured", "created_at")
    list_filter = ("work_type", "status", "featured", "is_synthetic")
    search_fields = ("title", "summary", "author_name", "school")
    raw_id_fields = ("author",)
    date_hierarchy = "created_at"


@admin.register(Exhibition)
class ExhibitionAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "curator", "status", "started_at", "ended_at")
    list_filter = ("status",)
    search_fields = ("title", "description")
    raw_id_fields = ("curator", "cover")


@admin.register(ExhibitionItem)
class ExhibitionItemAdmin(admin.ModelAdmin):
    list_display = ("id", "exhibition", "work", "sort_order", "note")
    search_fields = ("exhibition__title", "work__title", "note")
    raw_id_fields = ("exhibition", "work")
