from django.contrib import admin

from .models import AiCitation, AiConversation, AiMessage


@admin.register(AiConversation)
class AiConversationAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "title", "message_count", "updated_at")
    search_fields = ("title", "user__username")
    raw_id_fields = ("user",)


@admin.register(AiMessage)
class AiMessageAdmin(admin.ModelAdmin):
    list_display = ("id", "conversation", "role", "created_at")
    list_filter = ("role",)
    search_fields = ("content",)
    raw_id_fields = ("conversation",)


@admin.register(AiCitation)
class AiCitationAdmin(admin.ModelAdmin):
    list_display = ("id", "message", "entry", "title", "position")
    search_fields = ("title",)
    raw_id_fields = ("message", "entry")
