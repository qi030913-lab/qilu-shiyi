"""根路由：Django Admin + Ninja API（/api/v1）。"""

from django.conf import settings
from django.contrib import admin
from django.urls import path

from apps.common.api import api

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", api.urls),
]

# dev / 本地文件存储模式下托管用户上传的媒体文件
if settings.STORAGE_BACKEND == "local":
    from django.conf.urls.static import static

    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
