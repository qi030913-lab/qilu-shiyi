"""条目空间索引与 ngram 全文索引。

- location_point：Decimal 经纬度生成的 SRID 4326 POINT，配 SPATIAL INDEX，
  支撑阶段 5 的 ST_Distance_Sphere 附近推荐；
- ft_entry_ngram：(title, summary, content) ngram 全文索引，
  依赖服务端 ngram_token_size=2（docker-compose.dev.yml 已声明）。
"""

from django.db import migrations

# 轴序约定同 geo.0002：生成列 POINT(lng, lat) 内部按 X=经度/Y=纬度存储；
# 临时查询点统一 ST_GeomFromText('POINT(lng lat)', 4326, 'axis-order=long-lat')。
POINT_DDL = (
    "ALTER TABLE entries "
    "ADD COLUMN location_point POINT "
    "GENERATED ALWAYS AS (ST_SRID(POINT(location_lng, location_lat), 4326)) "
    "STORED NOT NULL SRID 4326"
)
SPATIAL_DDL = "ALTER TABLE entries ADD SPATIAL INDEX idx_entry_location_point (location_point)"
FULLTEXT_DDL = (
    "CREATE FULLTEXT INDEX ft_entry_ngram ON entries (title, summary, content) "
    "WITH PARSER ngram"
)

POINT_REVERSE = (
    "ALTER TABLE entries DROP INDEX idx_entry_location_point, DROP COLUMN location_point"
)
FULLTEXT_REVERSE = "DROP INDEX ft_entry_ngram ON entries"


class Migration(migrations.Migration):
    dependencies = [
        ("entries", "0001_initial"),
    ]

    operations = [
        migrations.RunSQL(sql=POINT_DDL, reverse_sql=migrations.RunSQL.noop),
        migrations.RunSQL(sql=SPATIAL_DDL, reverse_sql=POINT_REVERSE),
        migrations.RunSQL(sql=FULLTEXT_DDL, reverse_sql=FULLTEXT_REVERSE),
    ]
