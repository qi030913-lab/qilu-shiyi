from django.contrib import admin

from .models import CityLandmark, Region, RegionAlias


@admin.register(Region)
class RegionAdmin(admin.ModelAdmin):
    list_display = ("adcode", "name", "short_name", "level", "parent", "children_num")
    list_filter = ("level",)
    search_fields = ("adcode", "name", "short_name")
    raw_id_fields = ("parent",)


@admin.register(RegionAlias)
class RegionAliasAdmin(admin.ModelAdmin):
    list_display = ("id", "alias", "region", "note")
    search_fields = ("alias", "region__name")
    raw_id_fields = ("region",)


@admin.register(CityLandmark)
class CityLandmarkAdmin(admin.ModelAdmin):
    list_display = (
        "id", "region", "name", "preset_key", "image", "show_on_desktop",
        "show_on_mobile", "sort_order", "is_active",
    )
    list_filter = ("is_active", "show_on_desktop", "show_on_mobile")
    search_fields = ("name", "region__name")
    raw_id_fields = ("region", "image")
