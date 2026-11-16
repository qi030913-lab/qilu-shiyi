from django.apps import AppConfig


class SiteopsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.siteops"
    label = "siteops"
    verbose_name = "站点运营"
