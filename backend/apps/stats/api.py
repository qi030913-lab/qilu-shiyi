"""教学看板接口：全部从真实表/ActivitySnapshot 聚合，不再使用演示 mock 数字。

- /stats/platform：首页六指标
- /stats/growth-curve：平台快照按月聚合（近 6 个月）
- /stats/course-source：作品类型环图（URL 名沿用前端契约，口径在走查文档说明）
- /stats/relation-network：城市共建关系网（条目密度 TOP6）
- /news：由最新展览/精选作品/条目派生的站内动态，C4 起合并已发布公告（置顶优先）
"""

from __future__ import annotations

from collections import defaultdict

from django.db.models import Count, Sum
from ninja import Router

from apps.accounts.models import User
from apps.common.choices import VISIBLE_ENTRY_STATUSES as VISIBLE_ENTRY
from apps.common.choices import VISIBLE_WORK_STATUSES as VISIBLE_WORK
from apps.common.choices import ExhibitionStatus, WorkType
from apps.entries.models import Entry
from apps.siteops import services as siteops_services
from apps.stats.models import ActivitySnapshot
from apps.stats.schemas import (
    ChartSlice,
    GrowthCurve,
    NewsItem,
    PlatformStat,
    RelationNetwork,
    RelationNode,
)
from apps.taxonomy.models import Course
from apps.works.models import Exhibition, Work

router = Router(tags=["教学看板"])



def _format_count(value: int) -> str:
    return f"{value / 10000:.1f}万" if value >= 10000 else f"{value:,}"


@router.get("/stats/platform", response=list[PlatformStat], summary="首页平台六指标")
def platform_stats(request):
    entries = Entry.objects.filter(status__in=VISIBLE_ENTRY, deleted_at__isnull=True)
    # 市级归集：按 adcode 前四位去重；省级兜底（370000，出省条目）不计入市数
    city_prefixes = {
        str(e["region_id"])[:4]
        for e in entries.values("region_id")
        if e["region_id"] != 370000
    }
    entry_views = entries.aggregate(total=Sum("view_count"))["total"] or 0
    work_views = Work.objects.filter(status__in=VISIBLE_WORK, deleted_at__isnull=True).aggregate(
        total=Sum("view_count")
    )["total"] or 0
    return [
        {"key": "entries", "label": "文化条目", "value": _format_count(entries.count()), "sub": "四套素材 docx 导入"},
        {"key": "cities", "label": "已点亮地市", "value": str(len(city_prefixes)), "sub": "山东 16 市"},
        {"key": "students", "label": "学生参与", "value": str(User.objects.filter(role="student").count()),
         "sub": "实名注册账号"},
        {"key": "courses", "label": "共建课程", "value": str(Course.objects.count()), "sub": "实践周来源课程"},
        {"key": "exhibitions", "label": "教师策展",
         "value": str(Exhibition.objects.filter(status=ExhibitionStatus.PUBLISHED).count()), "sub": "数字展览"},
        {"key": "views", "label": "累计浏览", "value": _format_count(entry_views + work_views), "sub": "条目与作品合计"},
    ]


@router.get("/stats/growth-curve", response=GrowthCurve, summary="按月成长曲线（平台快照聚合）")
def growth_curve(request):
    rows = (
        ActivitySnapshot.objects.filter(scope="platform")
        .order_by("stat_date")
        .values("stat_date", "metrics")
    )
    buckets: dict[tuple[int, int], dict] = defaultdict(lambda: {"active": [], "submissions": 0, "views": 0})
    for row in rows:
        key = (row["stat_date"].year, row["stat_date"].month)
        metrics = row["metrics"]
        buckets[key]["active"].append(metrics.get("active_users", 0))
        buckets[key]["submissions"] += metrics.get("submissions", 0)
        buckets[key]["views"] += metrics.get("views", 0)

    months_sorted = sorted(buckets)[-6:]
    return {
        "months": [f"{month}月" for _year, month in months_sorted],
        "students": [round(sum(buckets[k]["active"]) / max(len(buckets[k]["active"]), 1)) for k in months_sorted],
        "works": [buckets[k]["submissions"] for k in months_sorted],
        # 前端口径 views 单位 ×1000
        "views": [round(buckets[k]["views"] / 1000) for k in months_sorted],
    }


@router.get("/stats/course-source", response=list[ChartSlice], summary="作品类型分布环图")
def course_source(request):
    labels = dict(WorkType.choices)
    rows = (
        Work.objects.filter(status__in=VISIBLE_WORK, deleted_at__isnull=True)
        .values("work_type")
        .annotate(n=Count("id"))
        .order_by("-n")
    )
    return [{"name": labels.get(row["work_type"], row["work_type"]), "value": row["n"]} for row in rows]


@router.get("/stats/relation-network", response=RelationNetwork, summary="城市共建关系网 TOP6")
def relation_network(request):
    # 条目按市归集（adcode 前四位），取密度最高的 6 市
    rows = (
        Entry.objects.filter(status__in=VISIBLE_ENTRY, deleted_at__isnull=True)
        .values("region_id")
        .annotate(n=Count("id"))
    )
    city_counter: dict[int, int] = defaultdict(int)
    for row in rows:
        city_adcode = int(str(row["region_id"])[:4] + "00")
        city_counter[city_adcode] += row["n"]
    top = sorted(city_counter.items(), key=lambda item: item[1], reverse=True)[:6]

    from apps.geo.models import Region

    regions = {r.adcode: r for r in Region.objects.filter(adcode__in=[adcode for adcode, _ in top])}
    nodes = [
        RelationNode(
            name=f"{regions[adcode].short_name or regions[adcode].name}·乡土共建",
            value=f"{count} 条条目",
        )
        for adcode, count in top
        if adcode in regions
    ]
    return {"center": {"name": "齐鲁拾遗\n续写社区"}, "nodes": nodes}


@router.get("/news", response=list[NewsItem],
            summary="站内动态（展览/精选作品/新条目派生 + 已发布公告，置顶优先，最多 5 条）")
def latest_news(request):
    items: list[dict] = []
    for exhibition in Exhibition.objects.filter(status=ExhibitionStatus.PUBLISHED).order_by("-started_at")[:2]:
        items.append({
            "title": exhibition.title,
            "date": exhibition.started_at.isoformat() if exhibition.started_at else "",
            "dot": "primary",
        })
    for work in Work.objects.filter(featured=True, deleted_at__isnull=True).order_by("-created_at")[:3]:
        items.append({"title": f"优秀学生作品：{work.title}", "date": work.created_at.date().isoformat(),
                      "dot": "cinnabar"})
    for entry in Entry.objects.filter(status__in=VISIBLE_ENTRY, deleted_at__isnull=True).order_by("-updated_at")[:2]:
        items.append({"title": f"新条目入库：{entry.title}", "date": entry.updated_at.date().isoformat(),
                      "dot": "jade"})
    # C4：公告并入动态流，dot=ochre、带 type 判别；_pinned 仅为排序服务，出参前剥离
    for announcement in siteops_services.get_public_announcements():
        items.append({
            "title": announcement.title,
            "date": announcement.created_at.date().isoformat(),
            "dot": "ochre",
            "type": "announcement",
            "_pinned": announcement.is_pinned,
        })
    items.sort(key=lambda item: (item.get("_pinned", False), item["date"]), reverse=True)
    return [
        {"id": idx, **{k: v for k, v in item.items() if k != "_pinned"}}
        for idx, item in enumerate(items[:5], start=1)
    ]
