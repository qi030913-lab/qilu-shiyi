"""知识图谱种子：按规则生成 EntryRelation 边，灌活详情页相关推荐。

规则只用可解释的结构化信号，不引入向量 / LLM：
- 枢纽选取：可见条目按分类轮询、类内按热度（view_count）取最多 20 个，
  保证七个分类均有代表，避免热门分类垄断图谱（策划口径：单图 ≤20 节点）；
- 配对信号：同分类 → similar（同类）；共享标签 / 同地市 → related（相关）；
  三类信号全不命中的条目对不连边，绝不凑噪声边；
- 权重 = 命中维度数（同类 1 + 共享标签 min(标签数,2) + 同地市 1，区间 1..4），
  详情页 _related_ids 按 -weight 取边；
- 边预算 50 条（含双向）：合格条目对按权重降序取前 25 对，每对落双向两条，
  满足「关系 50 上限」；合格对不足 25 时如实少建。

continuation（续写）/ origin（源流）需要人工策展判断，一期不做规则推断，
留给 Django Admin 人工编目与二期。

幂等口径：
- 默认 get_or_create 重跑收敛，既有边的权重漂移会被校正回规则口径；
- --flush 先清空 EntryRelation 全表再重建（表内当前无其他写入方，安全）；
- --dry-run 只打印建边计划，不写库。

用法：
    python manage.py seed_relations
    python manage.py seed_relations --dry-run
    python manage.py seed_relations --flush
"""

from __future__ import annotations

from collections import defaultdict
from itertools import combinations

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.common.choices import EntryStatus
from apps.entries.models import Entry, EntryRelation, EntryTag

# 策划口径（walkthrough-phase6 第七节）：知识图谱 20 节点 / 关系 50 条上限
GRAPH_NODE_CAP = 20
GRAPH_EDGE_CAP = 50
# 共享标签在权重里最多计 2，避免标签多的条目对单边权重失衡
TAG_WEIGHT_CAP = 2

VISIBLE = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)


def select_hubs(limit: int = GRAPH_NODE_CAP) -> list[Entry]:
    """分类轮询选枢纽：类内按热度排队，大类优先出列但每轮每类只出一个。"""
    visible = list(
        Entry.objects.filter(status__in=VISIBLE, deleted_at__isnull=True).order_by(
            "-view_count", "id"
        )
    )
    queues: dict[int, list[Entry]] = defaultdict(list)
    for entry in visible:
        queues[entry.category_id].append(entry)
    # 大类先轮转，保证条目极少的分类也能尽早拿到名额
    category_keys = sorted(queues, key=lambda k: (-len(queues[k]), k))

    hubs: list[Entry] = []
    cursor: dict[int, int] = defaultdict(int)
    while len(hubs) < limit:
        progressed = False
        for key in category_keys:
            if cursor[key] < len(queues[key]):
                hubs.append(queues[key][cursor[key]])
                cursor[key] += 1
                progressed = True
                if len(hubs) == limit:
                    break
        if not progressed:
            break
    return hubs


def score_pair(a: Entry, b: Entry, tag_sets: dict[int, set[str]]):
    """返回 (relation_type, weight)；无任何共同信号返回 None（不连边）。"""
    same_category = a.category_id == b.category_id
    shared_tags = tag_sets.get(a.id, set()) & tag_sets.get(b.id, set())
    # region_id 为区县级区划码，前四位即地市，同区县自然也同地市
    same_city = str(a.region_id)[:4] == str(b.region_id)[:4]
    if not (same_category or shared_tags or same_city):
        return None

    weight = int(same_category) + min(len(shared_tags), TAG_WEIGHT_CAP) + int(same_city)
    relation_type = "similar" if same_category else "related"
    return relation_type, weight


def build_plan(hubs: list[Entry]) -> list[tuple[Entry, Entry, str, int]]:
    """合格条目对按权重降序（id 兜底确定性）取前 25 对，每对后续落双向两条。"""
    tag_sets: dict[int, set[str]] = defaultdict(set)
    for entry_id, tag_name in EntryTag.objects.filter(entry__in=hubs).values_list(
        "entry_id", "tag__name"
    ):
        tag_sets[entry_id].add(tag_name)

    plan: list[tuple[Entry, Entry, str, int]] = []
    for a, b in combinations(hubs, 2):
        scored = score_pair(a, b, tag_sets)
        if scored is not None:
            plan.append((a, b, scored[0], scored[1]))

    plan.sort(key=lambda item: (-item[3], item[0].id, item[1].id))
    pair_budget = GRAPH_EDGE_CAP // 2
    return plan[:pair_budget]


class Command(BaseCommand):
    help = "按规则生成知识图谱 EntryRelation 边（20 节点 / 50 边上限，幂等可重跑）"

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="只打印建边计划，不写库")
        parser.add_argument(
            "--flush",
            action="store_true",
            help="重建前先清空 EntryRelation 全表（默认增量 get_or_create）",
        )

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        dry_run = options["dry_run"]
        flush = options["flush"]

        hubs = select_hubs()
        if len(hubs) < 2:
            raise CommandError("可见条目不足 2 条，无法生成关系，请先跑导入与种子链")

        plan = build_plan(hubs)
        if not plan:
            self.stdout.write(
                self.style.WARNING("枢纽条目间无任何共同信号，本次不生成关系边")
            )
            return

        self.stdout.write(
            f"枢纽 {len(hubs)} 个（节点上限 {GRAPH_NODE_CAP}），"
            f"入选条目对 {len(plan)} 对 → 双向边 {len(plan) * 2} 条（边上限 {GRAPH_EDGE_CAP}）"
        )
        for a, b, relation_type, weight in plan:
            self.stdout.write(
                f"[{relation_type} w{weight}] #{a.id} {a.title} ↔ #{b.id} {b.title}"
            )

        if dry_run:
            self.stdout.write(self.style.SUCCESS("dry-run 完成：未写库"))
            return

        if flush:
            deleted, _ = EntryRelation.objects.all().delete()
            self.stdout.write(f"--flush：清空既有关系行 {deleted} 条")

        created = kept = updated = 0
        for a, b, relation_type, weight in plan:
            for source, target in ((a, b), (b, a)):
                relation, was_created = EntryRelation.objects.get_or_create(
                    from_entry=source,
                    to_entry=target,
                    relation_type=relation_type,
                    defaults={"weight": weight},
                )
                if was_created:
                    created += 1
                elif relation.weight != weight:
                    relation.weight = weight
                    relation.save(update_fields=["weight", "updated_at"])
                    updated += 1
                else:
                    kept += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"关系种子完成：新建 {created}、校正 {updated}、既有保留 {kept}；"
                f"覆盖节点 {EntryRelation.objects.values('from_entry').distinct().count()} 个"
            )
        )
