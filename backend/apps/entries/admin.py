from django.contrib import admin

from .models import (
    Claim,
    ClaimParticipant,
    Entry,
    EntryEmbedding,
    EntryRelation,
    EntryRevision,
    EntryTag,
    EntryTopic,
)


@admin.register(Entry)
class EntryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "title",
        "category",
        "region",
        "status",
        "geo_precision",
        "author_name",
        "source_doc",
        "view_count",
        "updated_at",
    )
    list_filter = ("status", "category", "geo_precision", "is_synthetic", "deleted_at")
    search_fields = ("title", "summary", "content", "region_name", "author_name", "original_category")
    raw_id_fields = ("region", "author")
    date_hierarchy = "created_at"
    actions = ["mark_featured", "mark_published"]

    @admin.action(description="精选所选条目")
    def mark_featured(self, request, queryset) -> None:
        queryset.update(status="featured")

    @admin.action(description="发布所选条目")
    def mark_published(self, request, queryset) -> None:
        queryset.update(status="published")


@admin.register(EntryTag)
class EntryTagAdmin(admin.ModelAdmin):
    list_display = ("id", "entry", "tag")
    search_fields = ("entry__title", "tag__name")
    raw_id_fields = ("entry", "tag")


@admin.register(EntryTopic)
class EntryTopicAdmin(admin.ModelAdmin):
    list_display = ("id", "entry", "topic")
    raw_id_fields = ("entry",)


@admin.register(EntryRelation)
class EntryRelationAdmin(admin.ModelAdmin):
    list_display = ("id", "from_entry", "to_entry", "relation_type", "weight")
    list_filter = ("relation_type",)
    search_fields = ("from_entry__title", "to_entry__title")
    raw_id_fields = ("from_entry", "to_entry")


@admin.register(EntryRevision)
class EntryRevisionAdmin(admin.ModelAdmin):
    list_display = ("id", "entry", "version", "editor_name", "created_at")
    search_fields = ("entry__title", "editor_name", "change_note")
    raw_id_fields = ("entry", "editor")


@admin.register(Claim)
class ClaimAdmin(admin.ModelAdmin):
    list_display = ("id", "entry", "claimant_name", "status", "expires_at", "created_at")
    list_filter = ("status",)
    search_fields = ("entry__title", "claimant_name", "reason")
    raw_id_fields = ("entry", "claimant")


@admin.register(ClaimParticipant)
class ClaimParticipantAdmin(admin.ModelAdmin):
    list_display = ("id", "claim", "user", "role")
    raw_id_fields = ("claim", "user")


@admin.register(EntryEmbedding)
class EntryEmbeddingAdmin(admin.ModelAdmin):
    list_display = ("id", "entry", "model_name", "dim", "created_at")
    search_fields = ("model_name", "entry__title")
    raw_id_fields = ("entry",)
