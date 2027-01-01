"""行政区划词表（省/市/区县三级自关联树）。

设计说明：
- adcode 直接作主键，与前端 Region.adcode、GeoJSON properties.adcode 全链路一致；
- 不引入 GeoDjango（slim 镜像无 GDAL），坐标以 Decimal 存储，
  POINT 生成列与 SPATIAL 索引由迁移 0002 的 RunSQL 建立，含 reverse SQL；
- 坐标一律 WGS-84，GCJ-02 转换二期处理。
"""

from django.db import models

from apps.common.choices import RegionLevel
from apps.common.models import TimeStampedModel


class Region(models.Model):
    adcode = models.PositiveIntegerField("行政区划代码", primary_key=True)
    name = models.CharField("名称", max_length=64)
    short_name = models.CharField("短名（去省/市后缀）", max_length=32)
    level = models.CharField("层级", max_length=16, choices=RegionLevel.choices)
    parent = models.ForeignKey(
        "self",
        verbose_name="上级行政区",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="children",
    )
    center_lng = models.DecimalField("中心经度", max_digits=10, decimal_places=6)
    center_lat = models.DecimalField("中心纬度", max_digits=10, decimal_places=6)
    centroid_lng = models.DecimalField("质心经度", max_digits=10, decimal_places=6, null=True, blank=True)
    centroid_lat = models.DecimalField("质心纬度", max_digits=10, decimal_places=6, null=True, blank=True)
    children_num = models.PositiveIntegerField("下级数量", default=0)

    class Meta:
        db_table = "regions"
        verbose_name = "行政区划"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["level", "parent"], name="idx_region_level_parent"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return self.name


class RegionAlias(models.Model):
    """素材文档中的异名/功能区名 → 标准行政区。

    例如「黄渤海新区」吸附烟台市，「（泰山）」等括注由匹配器剥除，
    无法靠规则覆盖的历史地名在此登记，保证导入匹配可解释、可扩充。
    """

    region = models.ForeignKey(Region, verbose_name="标准行政区", on_delete=models.CASCADE, related_name="aliases")
    alias = models.CharField("别名", max_length=128, unique=True)
    note = models.CharField("备注", max_length=255, blank=True)

    class Meta:
        db_table = "region_aliases"
        verbose_name = "地区别名"
        verbose_name_plural = verbose_name

    def __str__(self) -> str:  # pragma: no cover
        return f"{self.alias} → {self.region.name}"


class CityLandmark(TimeStampedModel):
    """城市代表图标（地图点景插画）：省域地图按城市质心绘制，后台「地图组件运营」维护。

    图标来源二选一：preset_key 选择前端内置图库（13 张水墨 PNG），或 image 上传自定义图
    （优先 image）。show_on_desktop / show_on_mobile 控制两端可见性（原前端 desk 三态语义）；
    label_pos_* 控制市名标签相对图标的位置，空串走 ECharts 默认下方。
    同一城市同一端启用态仅允许一个图标，避免插画重叠。
    """

    region = models.ForeignKey(
        Region, verbose_name="城市", on_delete=models.CASCADE, related_name="landmarks"
    )
    name = models.CharField("地标名称", max_length=32)
    preset_key = models.CharField("内置图键", max_length=32, blank=True, default="")
    image = models.ForeignKey(
        "media.Media",
        verbose_name="自定义图标",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="city_landmarks",
    )
    show_on_desktop = models.BooleanField("桌面端显示", default=True)
    show_on_mobile = models.BooleanField("移动端显示", default=True)
    label_pos_desktop = models.CharField("桌面端标签位置", max_length=16, blank=True, default="")
    label_pos_mobile = models.CharField("移动端标签位置", max_length=16, blank=True, default="")
    sort_order = models.PositiveIntegerField("排序", default=0)
    is_active = models.BooleanField("启用", default=True, db_index=True)

    class Meta:
        db_table = "city_landmarks"
        verbose_name = "城市地标图标"
        verbose_name_plural = verbose_name
        ordering = ["region_id", "sort_order", "id"]
        indexes = [
            models.Index(fields=["region", "is_active"], name="idx_landmark_region_active"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return f"{self.region.name} · {self.name}"
