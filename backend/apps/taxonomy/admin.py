from django.contrib import admin

from .models import Category, Course, Tag, Topic


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("key", "label", "subtitle", "sort_order", "is_active")
    list_editable = ("sort_order", "is_active")
    search_fields = ("key", "label")


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "created_at")
    search_fields = ("name",)


@admin.register(Topic)
class TopicAdmin(admin.ModelAdmin):
    list_display = ("key", "label", "sort_order", "is_active")
    list_editable = ("sort_order", "is_active")


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "school", "sort_order")
    search_fields = ("name", "school")
