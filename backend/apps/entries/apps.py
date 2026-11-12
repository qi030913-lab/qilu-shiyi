from django.apps import AppConfig


class EntriesConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.entries"
    label = "entries"
    verbose_name = "文化条目"
