from django.contrib import admin

from .models import ActivitySnapshot, LearningEvent, StudentWatchlist


@admin.register(LearningEvent)
class LearningEventAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "event_type", "target_type", "target_id", "created_at")
    list_filter = ("event_type", "target_type")
    search_fields = ("event_type", "target_id")
    raw_id_fields = ("user",)
    date_hierarchy = "created_at"


@admin.register(ActivitySnapshot)
class ActivitySnapshotAdmin(admin.ModelAdmin):
    list_display = ("id", "scope", "ref_id", "stat_date")
    list_filter = ("scope",)
    date_hierarchy = "stat_date"


@admin.register(StudentWatchlist)
class StudentWatchlistAdmin(admin.ModelAdmin):
    list_display = ("id", "teacher", "student", "level", "is_resolved", "created_at")
    list_filter = ("level", "is_resolved")
    search_fields = ("reason",)
    raw_id_fields = ("teacher", "student")
