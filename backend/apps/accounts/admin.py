from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from .models import AuditLog, Class, ClassStudent, Notification, User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    list_display = ("id", "username", "display_name", "role", "school", "class_name", "is_synthetic", "is_active")
    list_filter = ("role", "is_synthetic", "is_active", "is_staff")
    search_fields = ("username", "display_name", "school", "class_name")
    fieldsets = DjangoUserAdmin.fieldsets + (
        ("齐鲁拾遗档案", {"fields": ("role", "display_name", "school", "class_name", "avatar", "is_synthetic")}),
    )


@admin.register(Class)
class ClassAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "school", "teacher", "is_synthetic")
    list_filter = ("is_synthetic",)
    search_fields = ("name", "school")
    raw_id_fields = ("teacher",)


@admin.register(ClassStudent)
class ClassStudentAdmin(admin.ModelAdmin):
    list_display = ("id", "clazz", "student")
    search_fields = ("clazz__name", "student__username", "student__display_name")
    raw_id_fields = ("clazz", "student")


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "category", "title", "read_at", "created_at")
    list_filter = ("category", "read_at")
    search_fields = ("title", "content", "user__username")
    raw_id_fields = ("user",)


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("id", "actor", "action", "target_type", "target_id", "created_at")
    list_filter = ("action", "target_type")
    search_fields = ("target_id", "detail")
    raw_id_fields = ("actor",)
    date_hierarchy = "created_at"
