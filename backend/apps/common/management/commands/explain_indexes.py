"""索引核查：物理盘点 + 真实 ORM 查询的 EXPLAIN 取证（阶段 7 验收）。

在后端容器内运行：
    python manage.py explain_indexes

判定口径：
- 专用访问结构（ngram FULLTEXT ×2、SPATIAL ×2）为硬断言：
  * FULLTEXT：生产查询的 EXPLAIN 必须实际命中 FULLTEXT 索引；
  * SPATIAL：生产两阶段谓词（MBR 信封 + ST_Distance_Sphere 精筛）的
    EXPLAIN 中预期索引必须进入优化器候选（possible_keys/key），并以
    FORCE INDEX 实证该索引可提供 range 访问——小表（百余行）优化器
    合法选择全扫，随数据增长自动切换，不以当前 key 是否选中论成败；
- 复合 BTREE 索引为软核查：打印优化器实际选择的 key，小表全扫属于
  优化器合法决策，只记录不判失败，物理存在性由第一部分 inventory 兜底。
"""

from __future__ import annotations

from django.core.management.base import BaseCommand
from django.db import connection

from apps.accounts.models import Notification, User
from apps.ai.models import AiMessage
from apps.entries.api import _envelope_wkt, _ngram, _visible_queryset
from apps.entries.models import Claim, Entry
from apps.geo.models import Region
from apps.interaction.models import Comment
from apps.reviews.models import ReviewTask

# 物理盘点范围：表 -> 预期至少存在的索引名
EXPECTED_INDEXES: dict[str, set[str]] = {
    "entries": {
        "ft_entry_ngram",
        "idx_entry_location_point",
        "idx_entry_cat_status",
        "idx_entry_region_status",
        "idx_entry_updated",
        "idx_entry_views",
    },
    "regions": {"idx_region_center_point", "idx_region_level_parent"},
    "ai_messages": {"ft_aimsg_ngram"},
    "review_tasks": {"idx_review_status_time", "idx_review_target"},
    "users": {"idx_user_role_synth"},
    "comments": {"idx_comment_entry_time", "idx_comment_status"},
    "notifications": {"idx_notif_user_time", "idx_notif_unread"},
    "claims": {"idx_claim_status_time"},
}

# FULLTEXT 必须带 ngram parser 的表
NGRAM_TABLES = ["entries", "ai_messages"]


class Command(BaseCommand):
    help = "索引物理盘点与 EXPLAIN 执行计划取证（阶段 7 验收）"

    def __init__(self) -> None:
        super().__init__()
        self.failures: list[str] = []

    # ---------- 工具 ----------
    def _section(self, title: str) -> None:
        self.stdout.write(self.style.MIGRATE_HEADING(f"\n{'=' * 20} {title} {'=' * 20}"))

    def _hard_check(self, name: str, expected: str, explain_text: str) -> None:
        ok = expected in explain_text
        line = f"[{'PASS' if ok else 'FAIL'}] {name}：期望命中 {expected}"
        self.stdout.write(self.style.SUCCESS(line) if ok else self.style.ERROR(line))
        if not ok:
            self.failures.append(f"{name} 未命中 {expected}")
        self.stdout.write(explain_text)

    def _soft_check(self, name: str, expected: str, explain_text: str) -> None:
        first_row = explain_text.splitlines()[1] if len(explain_text.splitlines()) > 1 else explain_text
        self.stdout.write(f"[INFO] {name}：预期候选 {expected}")
        self.stdout.write(explain_text)

    def _spatial_checks(
        self,
        name: str,
        table: str,
        column: str,
        index: str,
        radius: int,
        pk_col: str = "id",
    ) -> None:
        """空间索引两段取证：生产谓词候选 + FORCE INDEX range 实证。

        两段都走原生表格型 EXPLAIN：Django 的 .explain() 在 MySQL 8.4 下
        使用 FORMAT=TREE，未选中的候选索引不会出现在树里，无法据此判断
        possible_keys；表格型 EXPLAIN 同时给出 possible_keys 与 key。
        """
        lng, lat = 117.0, 36.65  # 济南附近
        wkt = f"POINT({lng} {lat})"
        box_wkt = _envelope_wkt(lng, lat, radius)
        point = "ST_GeomFromText(%s, 4326, 'axis-order=long-lat')"
        # entries 补齐全局可见性条件，与 /entries/nearby 的 _visible_queryset 同口径
        visibility = (
            "status IN ('published','featured') AND deleted_at IS NULL AND "
            if table == "entries"
            else ""
        )
        where_sql = (
            f"{visibility}MBRContains({point}, {column}) "
            f"AND ST_Distance_Sphere({column}, {point}) < %s"
        )
        params = [box_wkt, wkt, radius]

        def _tabular_explain(force: bool) -> dict:
            hint = f"FORCE INDEX ({index})" if force else ""
            with connection.cursor() as cur:
                cur.execute(
                    f"EXPLAIN SELECT {pk_col} FROM {table} {hint} WHERE {where_sql}",
                    params,
                )
                cols = [c[0] for c in cur.description]
                return dict(zip(cols, cur.fetchone()))

        # 取证 A：生产两阶段谓词，索引必须进入优化器候选（小表可能实际选全扫）
        plan = _tabular_explain(force=False)
        candidates = {k.strip() for k in (plan.get("possible_keys") or "").split(",") if k.strip()}
        in_candidates = index in candidates
        line = f"[{'PASS' if in_candidates else 'FAIL'}] {name}：{index} 进入优化器候选（possible_keys）"
        self.stdout.write(self.style.SUCCESS(line) if in_candidates else self.style.ERROR(line))
        if not in_candidates:
            self.failures.append(f"{name} {index} 未进入优化器候选（possible_keys={plan.get('possible_keys')}）")
        self.stdout.write(
            "    " + " | ".join(f"{k}={plan.get(k)}" for k in ("type", "possible_keys", "key", "rows", "Extra"))
        )

        # 取证 B：FORCE INDEX 实证索引可提供 range 访问，排除"建了用不上"
        forced_plan = _tabular_explain(force=True)
        forced = forced_plan.get("key") == index and forced_plan.get("type") == "range"
        line = f"[{'PASS' if forced else 'FAIL'}] {name}：FORCE INDEX 实证 range 访问（{index}）"
        self.stdout.write(self.style.SUCCESS(line) if forced else self.style.ERROR(line))
        if not forced:
            self.failures.append(
                f"{name} FORCE INDEX 未走 {index} range（实际 type={forced_plan.get('type')} key={forced_plan.get('key')}）"
            )
        self.stdout.write(
            "    "
            + " | ".join(f"{k}={forced_plan.get(k)}" for k in ("type", "possible_keys", "key", "rows", "Extra"))
        )

    # ---------- 主流程 ----------
    def handle(self, *args, **options) -> None:
        self._inventory()
        self._ngram_parser()
        self._explain_probes()

        self._section("结论")
        if self.failures:
            for f in self.failures:
                self.stdout.write(self.style.ERROR(f"  FAIL: {f}"))
            raise SystemExit(1)
        self.stdout.write(self.style.SUCCESS("全部硬断言通过（FULLTEXT ×2 / SPATIAL ×2 命中，索引盘点齐全）"))

    # ---------- 1. 物理盘点 ----------
    def _inventory(self) -> None:
        self._section("1. 索引物理盘点（information_schema）")
        sql = """
            SELECT TABLE_NAME, INDEX_NAME, INDEX_TYPE,
                   GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS cols
            FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = %s
            GROUP BY TABLE_NAME, INDEX_NAME, INDEX_TYPE
            ORDER BY TABLE_NAME, INDEX_NAME
        """
        with connection.cursor() as cur:
            cur.execute(sql, [connection.settings_dict["NAME"]])
            rows = cur.fetchall()

        present: dict[str, set[str]] = {}
        for table, index, index_type, cols in rows:
            present.setdefault(table, set()).add(index)
            tag = {"FULLTEXT": "全文", "SPATIAL": "空间"}.get(index_type, "BTREE")
            self.stdout.write(f"  {table:14s} {index:28s} [{tag:2s}] ({cols})")

        for table, expected in EXPECTED_INDEXES.items():
            missing = expected - present.get(table, set())
            if missing:
                self.failures.append(f"{table} 缺索引：{sorted(missing)}")
                self.stdout.write(self.style.ERROR(f"  {table} 缺失：{sorted(missing)}"))

    # ---------- 2. ngram parser 声明 ----------
    def _ngram_parser(self) -> None:
        self._section("2. FULLTEXT 索引 parser 声明（SHOW CREATE TABLE）")
        with connection.cursor() as cur:
            for table in NGRAM_TABLES:
                cur.execute(f"SHOW CREATE TABLE {table}")
                ddl = cur.fetchone()[1]
                # MySQL 回显为 `/*!50100 WITH PARSER `ngram` */`：版本注释 + 反引号，
                # 归一化后再断言，避免把真实生效的 ngram parser 误判为缺失
                norm = ddl.replace("`", "").replace("/*!", " ").replace("*/", " ")
                ok = "WITH PARSER ngram" in norm
                line = f"[{'PASS' if ok else 'FAIL'}] {table} FULLTEXT WITH PARSER ngram"
                self.stdout.write(self.style.SUCCESS(line) if ok else self.style.ERROR(line))
                if not ok:
                    self.failures.append(f"{table} FULLTEXT 未使用 ngram parser")

    # ---------- 3. EXPLAIN 取证 ----------
    def _explain_probes(self) -> None:
        self._section("3. EXPLAIN 执行计划取证（真实 ORM 查询路径）")

        # 3.1 ngram 全文：与 /entries?keyword= 同一条 _ngram 构造
        self._hard_check(
            "条目 ngram 全文检索（MATCH ... AGAINST BOOLEAN MODE）",
            "ft_entry_ngram",
            _ngram(_visible_queryset(), "风筝").explain(),
        )

        # 3.2 条目空间索引：与 /entries/nearby 同一两阶段谓词
        # （MBRContains 信封粗筛 + ST_Distance_Sphere 圆域精筛）
        self._spatial_checks(
            "附近条目（MBR 信封 + 球面距离）",
            "entries",
            "location_point",
            "idx_entry_location_point",
            50000,
        )

        # 3.3 行政区划空间索引（二期附近行政区预留，同口径验证）
        self._spatial_checks(
            "行政区空间距离（center_point SPATIAL）",
            "regions",
            "center_point",
            "idx_region_center_point",
            100000,
            pk_col="adcode",
        )

        # 3.4 AI 消息 ngram 全文（提问词云/高频难点）
        ai_qs = AiMessage.objects.extra(
            where=["MATCH(content) AGAINST (%s IN BOOLEAN MODE)"],
            params=["风筝"],
        )
        self._hard_check(
            "AI 消息 ngram 全文（ft_aimsg_ngram）",
            "ft_aimsg_ngram",
            ai_qs.explain(),
        )

        # 3.5 复合 BTREE：软核查，记录优化器真实选择
        category_id = Entry.objects.values_list("category_id", flat=True).first()
        entry_id = Entry.objects.values_list("id", flat=True).first()
        user_id = User.objects.filter(role="teacher").values_list("id", flat=True).first()

        self._soft_check(
            "条目分类+状态过滤（idx_entry_cat_status）",
            "idx_entry_cat_status",
            Entry.objects.filter(category_id=category_id, status="published").explain(),
        )
        self._soft_check(
            "条目市级 adcode 范围+状态（idx_entry_region_status）",
            "idx_entry_region_status",
            Entry.objects.filter(region_id__gte=370100, region_id__lt=370200).explain(),
        )
        self._soft_check(
            "审核队列 状态+时间倒序（idx_review_status_time）",
            "idx_review_status_time",
            ReviewTask.objects.filter(status="pending").order_by("-created_at").explain(),
        )
        self._soft_check(
            "用户 角色+合成标记（idx_user_role_synth）",
            "idx_user_role_synth",
            User.objects.filter(role="student", is_synthetic=True).explain(),
        )
        self._soft_check(
            "评论 条目+时间倒序（idx_comment_entry_time）",
            "idx_comment_entry_time",
            Comment.objects.filter(entry_id=entry_id).order_by("-created_at").explain(),
        )
        self._soft_check(
            "通知 用户+时间倒序（idx_notif_user_time）",
            "idx_notif_user_time",
            Notification.objects.filter(user_id=user_id).order_by("-created_at").explain(),
        )
        self._soft_check(
            "认领 状态+时间倒序（idx_claim_status_time）",
            "idx_claim_status_time",
            Claim.objects.filter(status="pending").order_by("-created_at").explain(),
        )
        self._soft_check(
            "行政区 层级+父级（idx_region_level_parent）",
            "idx_region_level_parent",
            Region.objects.filter(level="city", parent_id=370000).explain(),
        )
