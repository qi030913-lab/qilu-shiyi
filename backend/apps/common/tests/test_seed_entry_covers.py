"""Seedream 条目封面种子回归：映射解析、幂等重跑、dry-run、失败显式化。"""

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import override_settings
from PIL import Image

from apps.common.management.commands.seed_entry_covers import COVER_SEED
from apps.entries.models import Entry
from apps.entries.schemas import cover_url
from apps.media.models import EntryMedia, Media

pytestmark = pytest.mark.django_db


@pytest.fixture()
def seeded(tmp_path):
    """铺好 166 条 docx 真实条目（媒体目录指向临时路径，不污染仓库 media/）。

    返回 (tmp_path, 导入后的 Media/EntryMedia 基线计数)，封面命令的断言
    全部相对基线做增量比较——docx 导入本身会建 117 个媒体行。
    """
    call_command("seed_regions", verbosity=0)
    call_command("seed_taxonomy", verbosity=0)
    media_dir = tmp_path / "media"
    with override_settings(MEDIA_ROOT=str(media_dir)):
        call_command("import_docx", verbosity=0)
    baseline = {
        "media": Media.objects.count(),
        "entry_media": EntryMedia.objects.count(),
    }
    return tmp_path, baseline


def _make_covers(dir_, *, width=800):
    """按 COVER_SEED 文件名生成 6 张可通过 Pillow 校验的 JPEG。"""
    dir_.mkdir(parents=True, exist_ok=True)
    for index, item in enumerate(COVER_SEED):
        # 不同纯色保证 sha256 互不相同，避免被内容去重折叠成同一 Media
        Image.new("RGB", (width, 450), (10 + index * 20, 80, 120)).save(
            dir_ / item["file"], format="JPEG"
        )


def test_seed_creates_six_curated_covers(seeded):
    tmp_path, baseline = seeded
    cover_dir = tmp_path / "covers"
    _make_covers(cover_dir)

    with override_settings(MEDIA_ROOT=str(tmp_path / "media")):
        call_command("seed_entry_covers", dir=str(cover_dir), verbosity=0)

    assert Media.objects.count() == baseline["media"] + len(COVER_SEED)
    new_links = EntryMedia.objects.filter(is_cover=True).order_by("-id")[: len(COVER_SEED)]
    assert new_links.count() == len(COVER_SEED)
    # 每条映射条目现在都能经序列化层解析出非空封面 URL
    for item in COVER_SEED:
        entry = Entry.objects.get(title=item["title"], region_id=item["adcode"])
        assert cover_url(entry) is not None


def test_seed_is_idempotent_on_rerun(seeded):
    tmp_path, baseline = seeded
    cover_dir = tmp_path / "covers"
    _make_covers(cover_dir)

    with override_settings(MEDIA_ROOT=str(tmp_path / "media")):
        call_command("seed_entry_covers", dir=str(cover_dir), verbosity=0)
        call_command("seed_entry_covers", dir=str(cover_dir), verbosity=0)

    assert Media.objects.count() == baseline["media"] + len(COVER_SEED)
    assert EntryMedia.objects.count() == baseline["entry_media"] + len(COVER_SEED)
    # 每个 (条目, 媒体) 组合唯一
    assert EntryMedia.objects.values("entry", "media").distinct().count() == EntryMedia.objects.count()


def test_dry_run_writes_nothing(seeded):
    tmp_path, baseline = seeded
    cover_dir = tmp_path / "covers"
    _make_covers(cover_dir)

    with override_settings(MEDIA_ROOT=str(tmp_path / "media")):
        call_command("seed_entry_covers", dir=str(cover_dir), dry_run=True, verbosity=0)

    assert Media.objects.count() == baseline["media"]
    assert EntryMedia.objects.count() == baseline["entry_media"]


def test_missing_image_file_raises(seeded):
    tmp_path, _ = seeded
    cover_dir = tmp_path / "covers"
    _make_covers(cover_dir)
    (cover_dir / COVER_SEED[0]["file"]).unlink()

    with pytest.raises(CommandError, match="封面素材缺失"):
        call_command("seed_entry_covers", dir=str(cover_dir), verbosity=0)


def test_unmappable_entry_raises_and_rolls_back(seeded, monkeypatch):
    tmp_path, baseline = seeded
    cover_dir = tmp_path / "covers"
    _make_covers(cover_dir)
    broken = [{**COVER_SEED[0], "title": "不存在的条目标题"}] + COVER_SEED[1:]
    monkeypatch.setattr(
        "apps.common.management.commands.seed_entry_covers.COVER_SEED", broken
    )

    with pytest.raises(CommandError, match="命中 0 条"):
        call_command("seed_entry_covers", dir=str(cover_dir), verbosity=0)
    # 事务整体回滚：失败前已处理的挂载也不落库
    assert EntryMedia.objects.count() == baseline["entry_media"]


def test_low_quality_source_still_flagged(seeded):
    tmp_path, baseline = seeded
    cover_dir = tmp_path / "covers-small"
    _make_covers(cover_dir, width=320)
    low_before = Media.objects.filter(is_low_quality=True).count()

    with override_settings(MEDIA_ROOT=str(tmp_path / "media")):
        call_command("seed_entry_covers", dir=str(cover_dir), verbosity=0)

    # 6 张新图全部低于 400px 宽，必须带低清标记，与导入器口径一致
    assert Media.objects.filter(is_low_quality=True).count() == low_before + len(COVER_SEED)
    assert baseline["media"] + len(COVER_SEED) == Media.objects.count()
