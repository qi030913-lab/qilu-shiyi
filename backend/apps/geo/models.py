"""行政区划词表（省/市/区县三级自关联树）。

设计说明：
- adcode 直接作主键，与前端 Region.adcode、GeoJSON properties.adcode 全链路一致；
- 不引入 GeoDjango（slim 镜像无 GDAL），坐标以 Decimal 存储，
  POINT 生成列与 SPATIAL 索引由迁移 0002 的 RunSQL 建立，含 reverse SQL；
- 坐标一律 WGS-84，GCJ-02 转换二期处理。
"""

from django.db import models

from apps.common.choices import RegionLevel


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
