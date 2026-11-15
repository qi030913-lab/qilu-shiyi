"""知识图谱关系种子回归：规模上限、双向对称、规则评分、幂等与 API 接通。

自带模块级 seeded 夹具（与 test_seed_entry_covers 同模式）：test_docx_import
会在 unblock 下 flush 清掉会话级 api_world，依赖它的模块在全套件顺序下拿不到
条目；本模块自行铺 166 条 docx 世界，测试函数的事务回滚保证用例间零污染。
"""

import pytest
from django.core.management import call_command
from django.db.models import Count
from django.test import override_settings
from ninja.testing import TestClient

from apps.common.api import api
from apps.common.management.commands.seed_relations import (
    GRAPH_EDGE_CAP,
    GRAPH_NODE_CAP,
    score_pair,
)
from apps.entries.models import Entry, EntryRelation, EntryTag

pytestmark = pytest.mark.django_db


@pytest.fixture(scope="module")
def seeded(django_db_setup, django_db_blocker, tmp_path_factory):
    media_dir = tmp_path_factory.mktemp("relations_media")
    with django_db_blocker.unblock():
        # 前序模块可能留过种子数据，关系回归以确定的 166 条世界为前提，先清场
        call_command("flush", interactive=False, verbosity=0)
        call_command("seed_regions", verbosity=0)
        call_command("seed_taxonomy", verbosity=0)
        with override_settings(MEDIA_ROOT=str(media_dir), IMPORT_REPORT_DIR=str(media_dir / "reports")):
            call_command("import_docx", verbosity=0)
    yield


@pytest.fixture()
def client(seeded):
    return TestClient(api)


def test_dry_run_writes_nothing(client):
    before = EntryRelation.objects.count()
    call_command("seed_relations", dry_run=True, verbosity=0)
    assert EntryRelation.objects.count() == before


def test_seed_creates_bounded_bidirectional_graph(client):
    call_command("seed_relations", verbosity=0)

    rows = list(EntryRelation.objects.values("from_entry_id", "to_entry_id", "relation_type", "weight"))
    # 策划口径：关系 ≤50 条，节点 ≤20 个；每条入选对落双向两条，行数必为偶数
    assert 0 < len(rows) <= GRAPH_EDGE_CAP
    assert len(rows) % 2 == 0
    nodes = {r["from_entry_id"] for r in rows} | {r["to_entry_id"] for r in rows}
    assert len(nodes) <= GRAPH_NODE_CAP

    # 双向对称：每条边都存在同类型同权重的反向边
    index = {(r["from_entry_id"], r["to_entry_id"]): (r["relation_type"], r["weight"]) for r in rows}
    for (source, target), (relation_type, weight) in index.items():
        assert index[(target, source)] == (relation_type, weight)

    # 一期规则只产 similar / related；continuation/origin 留给人工编目
    assert {r["relation_type"] for r in rows} <= {"similar", "related"}
    # 唯一约束口径：同一 (from, to, type) 不重复
    keys = [(r["from_entry_id"], r["to_entry_id"], r["relation_type"]) for r in rows]
    assert len(keys) == len(set(keys))


def test_idempotent_rerun_creates_nothing(client):
    call_command("seed_relations", verbosity=0)
    first = EntryRelation.objects.count()
    call_command("seed_relations", verbosity=0)
    assert EntryRelation.objects.count() == first


def test_flush_rebuilds_and_clears_stale_relations(client):
    call_command("seed_relations", verbosity=0)
    planned = EntryRelation.objects.count()

    # 手工造一条规则计划之外的陈旧关系（两个枢纽之外的条目）
    hub_ids = set(EntryRelation.objects.values_list("from_entry_id", flat=True).distinct())
    outsiders = Entry.objects.exclude(id__in=hub_ids)[:2]
    assert len(outsiders) == 2
    EntryRelation.objects.create(
        from_entry=outsiders[0], to_entry=outsiders[1], relation_type="origin", weight=1
    )
    assert EntryRelation.objects.count() == planned + 1

    call_command("seed_relations", flush=True, verbosity=0)
    # 陈旧边被 --flush 清掉，重建结果与纯规则计划一致
    assert EntryRelation.objects.count() == planned
    assert not EntryRelation.objects.filter(relation_type="origin").exists()


def test_score_pair_rules_on_unsaved_entries(seeded):
    # score_pair 只读 id/category_id/region_id 与传入 tag_sets，可用未入库实例纯测
    a = Entry(id=1, category_id=10, region_id=370100)
    b = Entry(id=2, category_id=10, region_id=370200)  # 与 a 同分类、异地市
    c = Entry(id=3, category_id=20, region_id=370100)  # 与 a 同地市、异分类
    d = Entry(id=4, category_id=20, region_id=370200)
    e = Entry(id=5, category_id=10, region_id=370100)  # 与 a 同分类同地市
    f = Entry(id=6, category_id=30, region_id=371300)  # 与谁都不搭

    # 仅同分类 → similar，权重 1
    assert score_pair(a, b, {}) == ("similar", 1)
    # 仅同地市 → related，权重 1
    assert score_pair(a, c, {}) == ("related", 1)
    # 仅共享标签（3 个）→ related，标签贡献封顶 2
    tags = {1: {"民俗", "手艺", "口述"}, 4: {"民俗", "手艺", "口述"}}
    assert score_pair(a, d, tags) == ("related", 2)
    # 三信号全中：同分类 + 1 标签 + 同地市 → similar，权重 3
    full_tags = {1: {"民俗"}, 5: {"民俗"}}
    assert score_pair(a, e, full_tags) == ("similar", 3)
    # 无任何共同信号 → 不连边
    assert score_pair(d, f, {}) is None


def test_related_api_serves_real_relations_after_seed(client):
    call_command("seed_relations", verbosity=0)
    hub_id = (
        EntryRelation.objects.values("from_entry_id")
        .annotate(n=Count("id"))
        .order_by("-n")
        .first()["from_entry_id"]
    )

    expected = list(
        EntryRelation.objects.filter(from_entry_id=hub_id)
        .order_by("-weight", "id")
        .values_list("to_entry_id", flat=True)[:4]
    )
    assert expected  # 枢纽条目确有出边

    detail = client.get(f"/entries/{hub_id}").json()
    # 详情 relatedIds 直接来自关系表，而非同分类热门兜底
    assert detail["relatedIds"] == expected

    related = client.get(f"/entries/{hub_id}/related").json()
    # /related 必须保持 _related_ids 的权重顺序，不能退回 queryset 默认排序
    assert [item["id"] for item in related] == expected


def test_tag_links_use_real_entry_tags(client):
    """规则边必须由真实共享标签/分类/地市支撑，抽查每条边至少命中一个信号。"""
    call_command("seed_relations", verbosity=0)
    tag_sets: dict[int, set[str]] = {}
    for entry_id, name in EntryTag.objects.values_list("entry_id", "tag__name"):
        tag_sets.setdefault(entry_id, set()).add(name)

    for relation in EntryRelation.objects.select_related("from_entry", "to_entry"):
        a, b = relation.from_entry, relation.to_entry
        same_category = a.category_id == b.category_id
        same_city = str(a.region_id)[:4] == str(b.region_id)[:4]
        shared = tag_sets.get(a.id, set()) & tag_sets.get(b.id, set())
        assert same_category or same_city or shared
        if relation.relation_type == "similar":
            assert same_category
