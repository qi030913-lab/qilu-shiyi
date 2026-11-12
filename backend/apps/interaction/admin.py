from django.contrib import admin

from .models import Comment, Favorite, Like


@admin.register(Favorite)
class FavoriteAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "entry", "created_at")
    search_fields = ("user__username", "entry__title")
    raw_id_fields = ("user", "entry")


@admin.register(Like)
class LikeAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "entry", "created_at")
    search_fields = ("user__username", "entry__title")
    raw_id_fields = ("user", "entry")


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("id", "entry", "author_name", "type", "status", "like_count", "created_at")
    list_filter = ("type", "status")
    search_fields = ("content", "author_name", "entry__title")
    raw_id_fields = ("entry", "user", "parent")
