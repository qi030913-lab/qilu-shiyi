from django.contrib import admin

from .models import ReviewLog, ReviewTask


@admin.register(ReviewTask)
class ReviewTaskAdmin(admin.ModelAdmin):
    list_display = ("id", "target_type", "target_id", "submitted_by", "assigned_to", "status", "created_at")
    list_filter = ("target_type", "status")
    search_fields = ("reason", "target_id")
    raw_id_fields = ("submitted_by", "assigned_to")
    date_hierarchy = "created_at"


@admin.register(ReviewLog)
class ReviewLogAdmin(admin.ModelAdmin):
    list_display = ("id", "task", "reviewer", "action", "created_at")
    list_filter = ("action",)
    search_fields = ("comment",)
    raw_id_fields = ("task", "reviewer")
