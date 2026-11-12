"""MySQL 空间索引迁移：center POINT 生成列 + SPATIAL INDEX。

不引入 GeoDjango（slim 镜像无 GDAL）：Decimal 经纬度为规范字段，
POINT 列由 MySQL 8 生成列机制自动同步，ST_Distance_Sphere / nearby 查询直接用它。
所有 RunSQL 均带 reverse SQL，migrate 与 migrate --backwards 都可执行。
"""

from django.db import migrations

# MySQL 8.4 地理 SRS 生成列语法：SRID 与 NOT NULL 必须后置。
# 轴序约定（8.4.13 实测）：
# - 生成列内 ST_SRID(POINT(lng, lat), 4326) 按内部 X=经度/Y=纬度 存储，
#   ST_Latitude/ST_Longitude 与 ST_Distance_Sphere 结果均正确；
# - 查询中临时构造点禁止裸写 ST_SRID(POINT(...),4326)（会触发 3732 纬度越界），
#   统一用 ST_GeomFromText('POINT(lng lat)', 4326, 'axis-order=long-lat')。
POINT_DDL = (
    "ALTER TABLE regions "
    "ADD COLUMN center_point POINT "
    "GENERATED ALWAYS AS (ST_SRID(POINT(center_lng, center_lat), 4326)) "
    "STORED NOT NULL SRID 4326"
)
SPATIAL_DDL = "ALTER TABLE regions ADD SPATIAL INDEX idx_region_center_point (center_point)"

POINT_REVERSE = (
    "ALTER TABLE regions DROP INDEX idx_region_center_point, DROP COLUMN center_point"
)


class Migration(migrations.Migration):
    dependencies = [
        ("geo", "0001_initial"),
    ]

    operations = [
        migrations.RunSQL(sql=POINT_DDL, reverse_sql=migrations.RunSQL.noop),
        migrations.RunSQL(sql=SPATIAL_DDL, reverse_sql=POINT_REVERSE),
    ]
