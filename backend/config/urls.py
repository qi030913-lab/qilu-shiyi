"""根路由：Django Admin + Ninja API（/api/v1）。"""

from django.contrib import admin
from django.urls import path

from apps.common.api import api

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", api.urls),
]
