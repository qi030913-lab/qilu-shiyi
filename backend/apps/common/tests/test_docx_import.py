"""四份真实 docx 的导入回归：解析计数、零静默丢失、幂等 upsert、封面规则。

地面真值（2026-11 人工核对）：
- 166 条目 = 会馆 44 + 泰安 33（27 传说 + 6 拆分别句）+ 罅隙 31 + 考述 58；
- 117 张图片（docx 包内另有 4 个 word/media/ 目录条目，早期被误算为 121）；
- 唯一人工复核项：连云港出省地点 1 条；无未映射分类、无坏图、无空正文。
"""

import json
from pathlib import Path

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.common.choices import EntryStatus
from apps.entries.models import Entry
from apps.media.models import EntryMedia, Media
from apps.taxonomy.models import Course

pytestmark = pytest.mark.django_db

EXPECTED = {
    "山东会馆商会": ("huiguan", 44, 21),
    "泰安传说": ("taian", 33, 25),
    "走进历史的罅隙": ("xiaxi", 31, 57),
    "考述": ("kaoshu", 58, 14),
}
TOTAL_ENTRIES = 166
TOTAL_MEDIA = 117


@pytest.fixture(scope="module")
def seeded(django_db_setup, django_db_blocker):
    with django_db_blocker.unblock():
        # API 测试的会话级夹具可能已灌入 166 条；导入回归以空库为前提，先清场
        call_command("flush", interactive=False, verbosity=0)
        call_command("seed_regions", verbosity=0)
        call_command("seed_taxonomy", verbosity=0)


@pytest.fixture()
def isolated_media(tmp_path):
    with override_settings(MEDIA_ROOT=str(tmp_path), IMPORT_REPORT_DIR=str(tmp_path / "reports")):
        yield tmp_path


def _source_dir():
    from django.conf import settings

    return Path(settings.SOURCE_DOC_DIR)


def _latest_report(report_dir: Path) -> dict:
    reports = sorted((report_dir / "reports").glob("import-*.json"))
    assert reports, "导入报告未生成"
    return json.loads(reports[-1].read_text(encoding="utf-8"))


def test_all_four_docx_present():
    docs = {p.name for p in _source_dir().glob("*.docx") if not p.name.startswith("~$")}
    for fragment in EXPECTED:
        assert any(fragment in name for name in docs), f"缺少素材文档：{fragment}"


def test_full_import_and_idempotency(seeded, isolated_media):
    call_command("import_docx", verbosity=0)
    assert Entry.objects.count() == TOTAL_ENTRIES
    assert Media.objects.count() == TOTAL_MEDIA
    assert EntryMedia.objects.count() == TOTAL_MEDIA
    # 磁盘文件与 Media 行一一对应
    files = [p for p in isolated_media.rglob("*") if p.is_file() and "reports" not in p.parts]
    assert len(files) == TOTAL_MEDIA

    report = _latest_report(isolated_media)
    by_file = {f["file"]: f for f in report["files"]}
    for fragment, (parser, entries, media) in EXPECTED.items():
        name = next(n for n in by_file if fragment in n)
        item = by_file[name]
        assert item["parser"] == parser
        assert item["entries_seen"] == entries
        assert item["media_parts_total"] == media
        assert item["media_seen"] == media
        assert item["media_unreferenced"] == []
        assert item["media_errors"] == []
        assert item["empty_content"] == []

    # 零静默丢失：唯一人工复核项是出省地点
    issues = [i for f in report["files"] for i in f["region_issues"]]
    assert len(issues) == 1
    assert issues[0]["issue"] == "region_out_of_scope"
    assert not [i for f in report["files"] for i in f["unmapped_categories"]]

    # 全部可发布（无未映射 → 无 draft）
    assert Entry.objects.exclude(status=EntryStatus.PUBLISHED).count() == 0

    # 重跑：0 新建、全量更新、媒体全复用
    call_command("import_docx", verbosity=0)
    assert Entry.objects.count() == TOTAL_ENTRIES
    assert Media.objects.count() == TOTAL_MEDIA
    second = _latest_report(isolated_media)
    assert second["totals"]["entries_created"] == 0
    assert second["totals"]["entries_updated"] == TOTAL_ENTRIES
    assert second["totals"]["media_created"] == 0
    assert second["totals"]["media_reused"] == TOTAL_MEDIA


def test_cover_rules_and_low_quality(seeded, isolated_media):
    call_command("import_docx", verbosity=0)
    # 低清图永远不做封面
    assert not EntryMedia.objects.filter(is_cover=True, media__is_low_quality=True).exists()
    # 每个有可用图片的条目恰好一张封面
    from django.db.models import Count, Q

    multi = (
        Entry.objects.annotate(n=Count("media_list", filter=Q(media_list__is_cover=True)))
        .filter(n__gt=1)
        .count()
    )
    assert multi == 0
    # 6 张低清图全部打标
    assert Media.objects.filter(is_low_quality=True).count() == 6


def test_known_data_quirks_normalized(seeded, isolated_media):
    call_command("import_docx", verbosity=0)
    # 编号重复的脏标题被清洗
    assert Entry.objects.filter(source_doc__contains="泰安", title="姊妹松").exists()
    assert not Entry.objects.filter(title__startswith="10").exists()
    # 课程名归一，无残留书名号
    assert list(Course.objects.values_list("name", flat=True)) == ["齐鲁历史与文化"]
    # 会馆商帮类型留痕 original_category，但分类显式归入 street
    guild = Entry.objects.filter(source_doc__contains="会馆").first()
    assert guild.category.key == "street"
    assert guild.original_category  # 原值保留
    # 泰安俗语拆分条目标注 parser_note
    idiom = Entry.objects.filter(parser_note__contains="拆分").first()
    assert idiom is not None
    assert idiom.category.key == "dialect"


def test_dry_run_writes_nothing(seeded, isolated_media):
    call_command("import_docx", dry_run=True, verbosity=0)
    assert Entry.objects.count() == 0
    assert Media.objects.count() == 0
    assert not [p for p in isolated_media.rglob("*") if p.is_file() and "reports" not in p.parts]
    report = _latest_report(isolated_media)
    assert report["dry_run"] is True
    assert report["totals"]["entries_seen"] == TOTAL_ENTRIES
