from django.contrib import admin

from .models import CurationReview


@admin.register(CurationReview)
class CurationReviewAdmin(admin.ModelAdmin):
    list_display = ("id", "entry", "teacher_name", "rating", "is_published", "created_at")
    list_filter = ("is_published", "rating")
    search_fields = ("entry__title", "teacher_name", "content")
    raw_id_fields = ("entry", "teacher")
